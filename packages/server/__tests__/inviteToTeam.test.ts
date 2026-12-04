import faker from 'faker'
import ms from 'ms'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {
  acceptTeamInvitation,
  getOrgMembership,
  getTestDomain,
  getTestEmail,
  SIGNUP_WITH_PASSWORD_MUTATION,
  sendIntranet,
  sendPublic,
  signUp
} from './common'

const INVITE_TO_TEAM_MUTATION = `
  mutation InviteToTeam($teamId: ID!, $meetingId: ID, $invitees: [Email!]!) {
    inviteToTeam(teamId: $teamId, meetingId: $meetingId, invitees: $invitees) {
      team {
        id
      }
      invitees {
        email
        status
        message
        suggestedEmail
      }
    }
  }
`

const ACCEPT_TEAM_INVITATION_MUTATION = `
  mutation AcceptTeamInvitation($invitationToken: ID!, $notificationId: ID) {
    acceptTeamInvitation(invitationToken: $invitationToken, notificationId: $notificationId) {
      team {
        id
      }
    }
  }
`

const inviteToTeam = (cookie: string, teamId: string, invitees: string[], meetingId?: string) =>
  sendPublic({
    query: INVITE_TO_TEAM_MUTATION,
    variables: {teamId, invitees, meetingId},
    cookie
  })

const sent = (email: string) => ({email, status: 'sent', message: null, suggestedEmail: null})

const getInvitationToken = async (email: string, teamId: string) => {
  const {token} = await getKysely()
    .selectFrom('TeamInvitation')
    .select('token')
    .where('email', '=', email)
    .where('teamId', '=', teamId)
    .executeTakeFirstOrThrow()
  return token
}

const setInvitationExpiry = (invitationToken: string, expiresAt: Date) =>
  getKysely()
    .updateTable('TeamInvitation')
    .set({expiresAt})
    .where('token', '=', invitationToken)
    .execute()

const getNotificationId = async (
  userId: string,
  teamId: string,
  type: 'TEAM_INVITATION' | 'KICKED_OUT'
) => {
  const {id} = await getKysely()
    .selectFrom('Notification')
    .select('id')
    .where('userId', '=', userId)
    .where('teamId', '=', teamId)
    .where('type', '=', type)
    .executeTakeFirstOrThrow()
  return id
}

const removeTeamMember = async (cookie: string, teamId: string, userId: string) => {
  const removalResponse = await sendPublic({
    query: `
      mutation RemoveTeamMember($teamId: ID!, $userId: ID!) {
        removeTeamMember(teamId: $teamId, userId: $userId) {
          __typename
        }
      }
    `,
    variables: {teamId, userId},
    cookie
  })
  expect(removalResponse).toMatchObject({
    data: {removeTeamMember: {__typename: 'RemoveTeamMemberPayload'}}
  })
}

const EXPIRED_ERROR = {
  message: 'The invitation has expired',
  extensions: {code: 'CONFLICT'}
}

const NOT_VALID_ERROR = {
  message: 'The invitation is not valid',
  extensions: {code: 'NOT_FOUND'}
}

const expectAcceptRefused = async (
  cookie: string,
  invitationToken: string,
  notificationIds: string[],
  error: typeof EXPIRED_ERROR
) => {
  for (const notificationId of [undefined, ...notificationIds]) {
    const acceptResponse = await sendPublic({
      query: ACCEPT_TEAM_INVITATION_MUTATION,
      variables: {invitationToken, notificationId},
      cookie
    })
    expect(acceptResponse).toMatchObject({data: null, errors: [error]})
  }
}

test('Invite to team, works for ordinary email domain', async () => {
  const [user1, user2] = await Promise.all([signUp(), signUp()])
  const {cookie, teamId} = user1
  const {email: inviteeEmail} = user2
  const newcomerEmail = getTestEmail()

  const res = await inviteToTeam(cookie, teamId, [newcomerEmail, inviteeEmail])

  expect(res).toMatchObject({
    data: {
      inviteToTeam: {
        team: {id: teamId},
        invitees: [sent(newcomerEmail), sent(inviteeEmail)]
      }
    }
  })
})

test('Invite to team, deny for untrusted domain', async () => {
  const [user1, user2] = await Promise.all([signUp(), signUp()])
  const {cookie, teamId} = user1
  const {email: inviteeEmail} = user2

  const res = await inviteToTeam(cookie, teamId, ['foo@qq.com', 'bar@vip.qq.com', inviteeEmail])

  expect(res.data.inviteToTeam.invitees).toEqual([
    {
      email: 'foo@qq.com',
      status: 'blockedDomain',
      message: expect.stringContaining('qq.com'),
      suggestedEmail: null
    },
    expect.objectContaining({email: 'bar@vip.qq.com', status: 'blockedDomain'}),
    sent(inviteeEmail)
  ])
})

test('Invite to team explains every address it skipped, in the order given', async () => {
  const user1 = await signUp()
  const {cookie, teamId, email: viewerEmail} = user1
  const newcomerEmail = getTestEmail()

  const res = await inviteToTeam(cookie, teamId, [
    viewerEmail,
    `  ${newcomerEmail.toUpperCase()} `,
    newcomerEmail
  ])

  expect(res.data.inviteToTeam.invitees).toEqual([
    expect.objectContaining({
      email: viewerEmail,
      status: 'alreadyOnTeam',
      message: expect.stringContaining('Already on')
    }),
    sent(newcomerEmail)
  ])
  const invitations = await getKysely()
    .selectFrom('TeamInvitation')
    .select('email')
    .where('teamId', '=', teamId)
    .execute()
  expect(invitations).toEqual([{email: newcomerEmail}])
})

test.each([
  'not-an-email',
  'two@example.com,three@example.com',
  'Jane <jane@example.com>',
  '"jane"@example.com'
])('Invite to team rejects %j before inviting anyone', async (malformed) => {
  const {cookie, teamId} = await signUp()

  const res = await inviteToTeam(cookie, teamId, [getTestEmail(), malformed])

  expect(res.data).toBeUndefined()
  expect(res.errors).toEqual([
    expect.objectContaining({
      message: expect.stringMatching(/invitees\[1\].*Not a valid email address$/)
    })
  ])
  const invitations = await getKysely()
    .selectFrom('TeamInvitation')
    .select('id')
    .where('teamId', '=', teamId)
    .execute()
  expect(invitations).toHaveLength(0)
})

test('Invite to team does not email the same address again within the cooldown', async () => {
  const {cookie, teamId} = await signUp()
  const email = getTestEmail()

  const first = await inviteToTeam(cookie, teamId, [email])
  const second = await inviteToTeam(cookie, teamId, [email])

  expect(first.data.inviteToTeam.invitees).toEqual([sent(email)])
  expect(second.data.inviteToTeam.invitees).toEqual([
    {
      email,
      status: 'alreadyInvited',
      message: expect.stringMatching(/^Invited just now\./),
      suggestedEmail: null
    }
  ])
  const invitations = await getKysely()
    .selectFrom('TeamInvitation')
    .select('id')
    .where('teamId', '=', teamId)
    .where('email', '=', email)
    .execute()
  expect(invitations).toHaveLength(1)
})

test('Invite to team refuses more than 50 addresses at once', async () => {
  const {cookie, teamId} = await signUp()
  const invitees = Array.from({length: 51}, () => getTestEmail())

  const res = await inviteToTeam(cookie, teamId, invitees)

  expect(res.data).toBeNull()
  expect(res.errors).toEqual([
    expect.objectContaining({
      message: 'You can invite up to 50 people at a time. Remove 1 and try again.',
      extensions: expect.objectContaining({code: 'TOO_MANY_INVITEES'})
    })
  ])
})

test('Invite to team refuses a meeting that is not on the team', async () => {
  const {cookie, teamId} = await signUp()

  const res = await inviteToTeam(cookie, teamId, [getTestEmail()], 'notARealMeetingId')

  expect(res.data).toBeNull()
  expect(res.errors).toEqual([expect.objectContaining({message: 'Meeting not found'})])
})

test('Only members of a team can invite to it', async () => {
  const [user1, user2] = await Promise.all([signUp(), signUp()])

  const res = await inviteToTeam(user2.cookie, user1.teamId, [getTestEmail()])

  expect(res.data).toBeNull()
  expect(res.errors).toEqual([expect.objectContaining({message: 'Viewer is not on team'})])
  const invitations = await getKysely()
    .selectFrom('TeamInvitation')
    .select('id')
    .where('teamId', '=', user1.teamId)
    .execute()
  expect(invitations).toHaveLength(0)
})

test('Invite to team explains the approved domains, but lets existing org members through', async () => {
  const [user1, user2] = await Promise.all([signUp(), signUp()])
  const {cookie, teamId, orgId, userId} = user1
  await inviteToTeam(cookie, teamId, [user2.email])
  const accepted = await sendPublic({
    query: ACCEPT_TEAM_INVITATION_MUTATION,
    variables: {invitationToken: await getInvitationToken(user2.email, teamId)},
    cookie: user2.cookie
  })
  expect(accepted).toMatchObject({data: {acceptTeamInvitation: {team: {id: teamId}}}})

  const approvedDomain = getTestDomain()
  await getKysely()
    .insertInto('OrganizationApprovedDomain')
    .values({orgId, addedByUserId: userId, domain: approvedDomain})
    .execute()
  const addTeamRes = await sendPublic({
    query: `
      mutation AddTeam($newTeam: NewTeamInput!) {
        addTeam(newTeam: $newTeam) {
          team { id }
        }
      }
    `,
    variables: {newTeam: {name: `Team ${generateUID()}`, orgId, isPublic: false}},
    cookie
  })
  const team2Id = addTeamRes.data.addTeam.team.id
  const approvedEmail = getTestEmail(approvedDomain)
  const offListEmail = getTestEmail()

  // the refreshed token includes team2. A raw Set-Cookie header is not a valid Cookie header, so pick out the auth cookie
  const authToken = addTeamRes.cookie.split('__Host-Http-authToken=')[1].split(';')[0]
  const res = await inviteToTeam(`__Host-Http-authToken=${authToken}`, team2Id, [
    approvedEmail,
    offListEmail,
    user2.email
  ])

  expect(res.data.inviteToTeam.invitees).toEqual([
    sent(approvedEmail),
    {
      email: offListEmail,
      status: 'notApproved',
      message: expect.stringContaining(approvedDomain),
      suggestedEmail: null
    },
    sent(user2.email)
  ])
})

test('Invite to team stops a team that never had an invitation accepted at 100', async () => {
  const {cookie, teamId, userId} = await signUp()
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60)
  await getKysely()
    .insertInto('TeamInvitation')
    .values(
      Array.from({length: 98}, () => ({
        id: generateUID(),
        email: getTestEmail(),
        invitedBy: userId,
        teamId,
        token: generateUID(),
        expiresAt,
        isMassInvite: false
      }))
    )
    .execute()

  const tooMany = await inviteToTeam(cookie, teamId, [
    getTestEmail(),
    getTestEmail(),
    getTestEmail()
  ])
  const justEnough = await inviteToTeam(cookie, teamId, [getTestEmail(), getTestEmail()])
  const oneTooMany = await inviteToTeam(cookie, teamId, [getTestEmail()])

  expect(tooMany.errors).toEqual([
    expect.objectContaining({
      message: expect.stringContaining('You can invite 2 more people now'),
      extensions: expect.objectContaining({code: 'UNACCEPTED_INVITATION_LIMIT'})
    })
  ])
  expect(justEnough.data.inviteToTeam.invitees).toEqual([
    expect.objectContaining({status: 'sent'}),
    expect.objectContaining({status: 'sent'})
  ])
  expect(oneTooMany.errors).toEqual([
    expect.objectContaining({
      message: expect.stringContaining("can't send more invitations until someone accepts one"),
      extensions: expect.objectContaining({code: 'UNACCEPTED_INVITATION_LIMIT'})
    })
  ])
})

const ADD_TEAM_MUTATION = `
  mutation AddTeam($newTeam: NewTeamInput!, $invitees: [Email!]) {
    addTeam(newTeam: $newTeam, invitees: $invitees) {
      team {
        id
      }
      invitees {
        email
        status
        message
        suggestedEmail
      }
    }
  }
`

test('Creating a team reports what happened to each invitee', async () => {
  const [user1, user2] = await Promise.all([signUp(), signUp()])
  const {cookie, orgId, email: viewerEmail} = user1
  const newcomerEmail = getTestEmail()

  const res = await sendPublic({
    query: ADD_TEAM_MUTATION,
    variables: {
      newTeam: {name: `Team ${generateUID()}`, orgId, isPublic: true},
      invitees: [newcomerEmail, 'x@qq.com', viewerEmail, user2.email]
    },
    cookie
  })

  expect(res.data.addTeam.invitees).toEqual([
    sent(newcomerEmail),
    expect.objectContaining({email: 'x@qq.com', status: 'blockedDomain'}),
    expect.objectContaining({email: viewerEmail, status: 'alreadyOnTeam'}),
    sent(user2.email)
  ])
  const teamId = res.data.addTeam.team.id
  const invitations = await getKysely()
    .selectFrom('TeamInvitation')
    .select('email')
    .where('teamId', '=', teamId)
    .orderBy('email')
    .execute()
  expect(invitations.map(({email}) => email)).toEqual([newcomerEmail, user2.email].sort())
})

test('Creating a team without invitees reports no invitations', async () => {
  const {cookie, orgId} = await signUp()

  const res = await sendPublic({
    query: ADD_TEAM_MUTATION,
    variables: {newTeam: {name: `Team ${generateUID()}`, orgId, isPublic: true}},
    cookie
  })

  expect(res.data.addTeam).toEqual({team: {id: expect.any(String)}, invitees: null})
})

test('Creating a team with more than 50 invitees creates nothing', async () => {
  const {cookie, orgId} = await signUp()
  const name = `Team ${generateUID()}`

  const res = await sendPublic({
    query: ADD_TEAM_MUTATION,
    variables: {
      newTeam: {name, orgId, isPublic: true},
      invitees: Array.from({length: 51}, () => getTestEmail())
    },
    cookie
  })

  expect(res.errors).toEqual([
    expect.objectContaining({extensions: expect.objectContaining({code: 'TOO_MANY_INVITEES'})})
  ])
  const teams = await getKysely()
    .selectFrom('Team')
    .select('id')
    .where('orgId', '=', orgId)
    .where('name', '=', name)
    .execute()
  expect(teams).toHaveLength(0)
})

test('Creating an org reports what happened to each invitee', async () => {
  const {cookie} = await signUp()
  const newcomerEmail = getTestEmail()

  const res = await sendPublic({
    query: `
      mutation AddOrg($newTeam: NewTeamInput!, $orgName: String!, $invitees: [Email!]) {
        addOrg(newTeam: $newTeam, orgName: $orgName, invitees: $invitees) {
          team {
            id
          }
          invitees {
            email
            status
          }
        }
      }
    `,
    variables: {
      newTeam: {name: `Team ${generateUID()}`, orgId: '', isPublic: true},
      orgName: `Org ${generateUID()}`,
      invitees: [newcomerEmail, 'y@tempmail.cn']
    },
    cookie
  })

  expect(res.data.addOrg.invitees).toEqual([
    {email: newcomerEmail, status: 'sent'},
    {email: 'y@tempmail.cn', status: 'blockedDomain'}
  ])
})

test('Team invite to an email acts as email verification', async () => {
  const user1 = await signUp()
  const {cookie, teamId} = user1

  const email = getTestEmail()

  const res = await inviteToTeam(cookie, teamId, [email])

  expect(res.data.inviteToTeam.invitees).toEqual([sent(email)])

  const password = faker.internet.password()
  const signUpWithInvite = await sendPublic({
    query: SIGNUP_WITH_PASSWORD_MUTATION,
    variables: {
      email,
      password,
      pseudoId: null,
      invitationToken: await getInvitationToken(email, teamId),
      params: ''
    }
  })

  expect(signUpWithInvite).toMatchObject({
    cookie: expect.anything(),
    data: {
      signUpWithPassword: {
        user: {
          id: expect.anything(),
          email
        }
      }
    }
  })
})

test('Existing user cannot accept a team invitation sent to a different email', async () => {
  const [user1, user2] = await Promise.all([signUp(), signUp()])
  const {cookie: user1Cookie, teamId} = user1
  const {cookie: user2Cookie} = user2

  const invitedEmail = getTestEmail()

  await inviteToTeam(user1Cookie, teamId, [invitedEmail])

  const acceptResult = await sendPublic({
    query: ACCEPT_TEAM_INVITATION_MUTATION,
    variables: {invitationToken: await getInvitationToken(invitedEmail, teamId)},
    cookie: user2Cookie
  })

  expect(acceptResult).toMatchObject({data: null, errors: [{extensions: {code: 'NOT_FOUND'}}]})
})

test('Team invite to an email acts as email verification only if the email matches', async () => {
  const user1 = await signUp()
  const {cookie, teamId} = user1

  const email = getTestEmail()

  const res = await inviteToTeam(cookie, teamId, [email])

  expect(res.data.inviteToTeam.invitees).toEqual([sent(email)])

  const differentEmail = email.replace('@', '+diff@')
  const password = faker.internet.password()

  const signUpWithInvite = await sendPublic({
    query: SIGNUP_WITH_PASSWORD_MUTATION,
    variables: {
      email: differentEmail,
      password,
      pseudoId: null,
      invitationToken: await getInvitationToken(email, teamId),
      params: ''
    }
  })

  expect(signUpWithInvite).toMatchObject({
    data: null,
    errors: [{extensions: {code: 'EMAIL_VERIFICATION_REQUIRED'}}]
  })
})

test('Accepting an invitation again returns the team', async () => {
  const [user1, user2] = await Promise.all([signUp(), signUp()])
  const {cookie: user1Cookie, teamId} = user1
  await inviteToTeam(user1Cookie, teamId, [user2.email])
  const invitationToken = await getInvitationToken(user2.email, teamId)

  const accepted = await sendPublic({
    query: ACCEPT_TEAM_INVITATION_MUTATION,
    variables: {invitationToken},
    cookie: user2.cookie
  })
  expect(accepted).toMatchObject({data: {acceptTeamInvitation: {team: {id: teamId}}}})

  const authToken = accepted.cookie.split('__Host-Http-authToken=')[1].split(';')[0]
  const acceptedAgain = await sendPublic({
    query: ACCEPT_TEAM_INVITATION_MUTATION,
    variables: {invitationToken},
    cookie: `__Host-Http-authToken=${authToken}`
  })
  expect(acceptedAgain.errors).toBeUndefined()
  expect(acceptedAgain.data).toEqual({acceptTeamInvitation: {team: {id: teamId}}})
})

test('An accepted invitation still opens the team after its expiry date', async () => {
  const [user1, user2] = await Promise.all([signUp(), signUp()])
  const {cookie: user1Cookie, teamId} = user1
  await inviteToTeam(user1Cookie, teamId, [user2.email])
  const invitationToken = await getInvitationToken(user2.email, teamId)
  const {cookie: memberCookie} = await acceptTeamInvitation(teamId, user2)
  await setInvitationExpiry(invitationToken, new Date(Date.now() - ms('1d')))

  const acceptResponse = await sendPublic({
    query: ACCEPT_TEAM_INVITATION_MUTATION,
    variables: {invitationToken},
    cookie: memberCookie
  })
  expect(acceptResponse.errors).toBeUndefined()
  expect(acceptResponse.data).toEqual({acceptTeamInvitation: {team: {id: teamId}}})
})

test('Accepting an invitation while signed out fails with UNAUTHENTICATED', async () => {
  const {cookie, teamId} = await signUp()
  const email = getTestEmail()
  await inviteToTeam(cookie, teamId, [email])

  const accepted = await sendPublic({
    query: ACCEPT_TEAM_INVITATION_MUTATION,
    variables: {invitationToken: await getInvitationToken(email, teamId)}
  })
  expect(accepted).toMatchObject({data: null, errors: [{extensions: {code: 'UNAUTHENTICATED'}}]})
})

test('Accepted invite token cannot be reused after leaving the team', async () => {
  const [user1, user2] = await Promise.all([signUp(), signUp()])
  const {cookie: user1Cookie, teamId, orgId} = user1
  const {cookie: user2Cookie, userId: user2Id, email: user2Email} = user2

  // User1 invites user2 to their team
  await inviteToTeam(user1Cookie, teamId, [user2Email])
  const token = await getInvitationToken(user2Email, teamId)

  // User2 accepts the invite and joins the team
  const {cookie: memberCookie} = await acceptTeamInvitation(teamId, user2)

  // User2 leaves the team
  await removeTeamMember(memberCookie, teamId, user2Id)
  expect(await getOrgMembership(user2Id, orgId)).toEqual({isOnOrg: true, teamIds: []})

  // User2 tries to accept the same invite token again — should fail
  const reAcceptResult = await sendPublic({
    query: ACCEPT_TEAM_INVITATION_MUTATION,
    variables: {invitationToken: token},
    cookie: user2Cookie
  })

  expect(reAcceptResult).toMatchObject({
    data: null,
    errors: [{message: 'The invitation has already been accepted', extensions: {code: 'CONFLICT'}}]
  })
})

test('Invitations to an archived team cannot be accepted', async () => {
  const [owner, invitee] = await Promise.all([signUp(), signUp()])
  const {cookie, teamId, orgId} = owner
  await inviteToTeam(cookie, teamId, [invitee.email])
  const invitationToken = await getInvitationToken(invitee.email, teamId)
  const notificationId = await getNotificationId(invitee.userId, teamId, 'TEAM_INVITATION')

  const archiveResponse = await sendPublic({
    query: `
      mutation ArchiveTeam($teamId: ID!) {
        archiveTeam(teamId: $teamId) {
          team {
            id
            isArchived
          }
        }
      }
    `,
    variables: {teamId},
    cookie
  })
  expect(archiveResponse).toMatchObject({
    data: {archiveTeam: {team: {id: teamId, isArchived: true}}}
  })
  await expectAcceptRefused(invitee.cookie, invitationToken, [notificationId], EXPIRED_ERROR)

  await setInvitationExpiry(invitationToken, new Date(Date.now() + ms('1d')))
  await expectAcceptRefused(invitee.cookie, invitationToken, [notificationId], NOT_VALID_ERROR)
  expect(await getOrgMembership(invitee.userId, orgId)).toEqual({isOnOrg: false, teamIds: []})
})

test('Pending invites expire when the last member leaves and stay expired if the team is unarchived', async () => {
  const [owner, invitee] = await Promise.all([signUp(), signUp()])
  const {cookie, userId, teamId, orgId} = owner
  await inviteToTeam(cookie, teamId, [invitee.email])
  const invitationToken = await getInvitationToken(invitee.email, teamId)
  const notificationId = await getNotificationId(invitee.userId, teamId, 'TEAM_INVITATION')

  await removeTeamMember(cookie, teamId, userId)
  const unarchivedTeam = await getKysely()
    .updateTable('Team')
    .set({isArchived: false})
    .where('id', '=', teamId)
    .where('isArchived', '=', true)
    .returning('id')
    .executeTakeFirst()
  expect(unarchivedTeam).toEqual({id: teamId})

  await expectAcceptRefused(invitee.cookie, invitationToken, [notificationId], EXPIRED_ERROR)
  expect(await getOrgMembership(invitee.userId, orgId)).toEqual({isOnOrg: false, teamIds: []})
})

test('Pending invites are invalidated when user is removed from org', async () => {
  const [user1, user2] = await Promise.all([signUp(), signUp()])
  const {cookie: user1Cookie, teamId: team1Id, orgId} = user1
  const {cookie: user2Cookie, userId: user2Id, email: user2Email} = user2

  // user1 invites user2 to team1 — user2 accepts and joins org1
  await inviteToTeam(user1Cookie, team1Id, [user2Email])

  await sendPublic({
    query: ACCEPT_TEAM_INVITATION_MUTATION,
    variables: {invitationToken: await getInvitationToken(user2Email, team1Id)},
    cookie: user2Cookie
  })

  // user2 is now in org1. user1 creates a second team and invites user2 in one call —
  // inviteToTeamHelper runs inside addTeam after tms is mutated, so the auth check is satisfied
  const addTeamResult = await sendPublic({
    query: `
      mutation AddTeam($newTeam: NewTeamInput!, $invitees: [Email!]) {
        addTeam(newTeam: $newTeam, invitees: $invitees) {
          team { id }
        }
      }
    `,
    variables: {newTeam: {name: 'Team 2', orgId, isPublic: false}, invitees: [user2Email]},
    cookie: user1Cookie
  })

  const team2Id = addTeamResult.data.addTeam.team.id
  const pendingToken = await getInvitationToken(user2Email, team2Id)

  // user1 (billing leader) removes user2 from org1
  await sendPublic({
    query: `
      mutation RemoveOrgUsers($userIds: [ID!]!, $orgId: ID!) {
        removeOrgUsers(userIds: $userIds, orgId: $orgId) {
          removedUserIds
        }
      }
    `,
    variables: {userIds: [user2Id], orgId},
    cookie: user1Cookie
  })

  // user2 tries to accept the still-pending invite for team2 — should fail because it was expired on removal
  const notificationIds = [
    await getNotificationId(user2Id, team2Id, 'TEAM_INVITATION'),
    await getNotificationId(user2Id, team1Id, 'KICKED_OUT')
  ]
  await expectAcceptRefused(user2Cookie, pendingToken, notificationIds, EXPIRED_ERROR)
  expect(await getOrgMembership(user2Id, orgId)).toEqual({isOnOrg: false, teamIds: []})
})

const createInviteLink = async (cookie: string, teamId: string) => {
  const createLinkResult = await sendPublic({
    query: `
      query CreateInviteLink($teamId: ID!) {
        viewer {
          team(teamId: $teamId) {
            massInvitation {
              id
            }
          }
        }
      }
    `,
    variables: {teamId},
    cookie
  })
  expect(createLinkResult.errors).toBeUndefined()
  return createLinkResult.data.viewer.team.massInvitation.id as string
}

const openInviteLink = async (token: string) => {
  const openLinkResult = await sendPublic({
    query: `
      query OpenInviteLink($token: ID!) {
        massInvitation(token: $token) {
          errorType
          inviterName
          teamId
          teamName
        }
      }
    `,
    variables: {token}
  })
  expect(openLinkResult.errors).toBeUndefined()
  return openLinkResult.data.massInvitation
}

const acceptInviteLink = (cookie: string, token: string) =>
  sendPublic({
    query: ACCEPT_TEAM_INVITATION_MUTATION,
    variables: {invitationToken: token},
    cookie
  })

const workingLink = (teamId: string) => ({
  errorType: null,
  inviterName: expect.any(String),
  teamId,
  teamName: expect.any(String)
})

const invalidLink = {errorType: 'notFound', inviterName: null, teamId: null, teamName: null}

const invalidInvitationError = {
  data: null,
  errors: [{message: 'The invitation is not valid', extensions: {code: 'NOT_FOUND'}}]
}

const getInvitationsByToken = (token: string) =>
  getKysely().selectFrom('TeamInvitation').select('id').where('token', '=', token).execute()

test('An invite link stops working once its creator is removed from the org', async () => {
  const [owner, invitee, newcomer] = await Promise.all([signUp(), signUp(), signUp()])
  const {teamId, orgId} = owner
  await inviteToTeam(owner.cookie, teamId, [invitee.email])
  const linkCreator = await acceptTeamInvitation(teamId, invitee)
  const token = await createInviteLink(linkCreator.cookie, teamId)
  expect(await openInviteLink(token)).toEqual(workingLink(teamId))

  const removeResult = await sendPublic({
    query: `
      mutation RemoveOrgUsers($userIds: [ID!]!, $orgId: ID!) {
        removeOrgUsers(userIds: $userIds, orgId: $orgId) {
          removedUserIds
        }
      }
    `,
    variables: {userIds: [linkCreator.userId], orgId},
    cookie: owner.cookie
  })
  expect(removeResult).toMatchObject({
    data: {removeOrgUsers: {removedUserIds: [linkCreator.userId]}}
  })

  expect(await openInviteLink(token)).toEqual(invalidLink)
  expect(await acceptInviteLink(linkCreator.cookie, token)).toMatchObject(invalidInvitationError)
  expect(await acceptInviteLink(newcomer.cookie, token)).toMatchObject(invalidInvitationError)

  const pg = getKysely()
  const [teamMembers, organizationUsers, invitations] = await Promise.all([
    pg
      .selectFrom('TeamMember')
      .select('userId')
      .where('teamId', '=', teamId)
      .where('isNotRemoved', '=', true)
      .execute(),
    pg
      .selectFrom('OrganizationUser')
      .select('userId')
      .where('orgId', '=', orgId)
      .where('removedAt', 'is', null)
      .execute(),
    getInvitationsByToken(token)
  ])
  expect(teamMembers).toEqual([{userId: owner.userId}])
  expect(organizationUsers).toEqual([{userId: owner.userId}])
  expect(invitations).toEqual([])
}, 15000)

test('An invite link from an org admin who is not on the team works until they lose that role', async () => {
  const [owner, admin, newcomer, lateNewcomer] = await Promise.all([
    signUp(),
    signUp(),
    signUp(),
    signUp()
  ])
  const {teamId, orgId} = owner
  await getKysely()
    .insertInto('OrganizationUser')
    .values({id: generateUID(), orgId, userId: admin.userId, role: 'ORG_ADMIN'})
    .execute()
  const token = await createInviteLink(admin.cookie, teamId)
  expect(await openInviteLink(token)).toEqual(workingLink(teamId))
  expect(await acceptInviteLink(newcomer.cookie, token)).toMatchObject({
    data: {acceptTeamInvitation: {team: {id: teamId}}}
  })

  const demoteResult = await sendIntranet({
    query: `
      mutation SetOrgUserRole($orgId: ID!, $userId: ID!, $role: OrgUserRole) {
        setOrgUserRole(orgId: $orgId, userId: $userId, role: $role) {
          __typename
        }
      }
    `,
    variables: {orgId, userId: admin.userId, role: 'BILLING_LEADER'}
  })
  expect(demoteResult).toMatchObject({
    data: {setOrgUserRole: {__typename: 'SetOrgUserRolePayload'}}
  })

  expect(await openInviteLink(token)).toEqual(invalidLink)
  expect(await acceptInviteLink(lateNewcomer.cookie, token)).toMatchObject(invalidInvitationError)
}, 15000)

test('An invite link stops working once its team is archived', async () => {
  const [owner, newcomer] = await Promise.all([signUp(), signUp()])
  const {cookie, teamId} = owner
  const token = await createInviteLink(cookie, teamId)
  expect(await openInviteLink(token)).toEqual(workingLink(teamId))

  const archiveResult = await sendPublic({
    query: `
      mutation ArchiveTeam($teamId: ID!) {
        archiveTeam(teamId: $teamId) {
          __typename
        }
      }
    `,
    variables: {teamId},
    cookie
  })
  expect(archiveResult).toMatchObject({data: {archiveTeam: {__typename: 'ArchiveTeamPayload'}}})

  expect(await openInviteLink(token)).toEqual(invalidLink)
  expect(await acceptInviteLink(newcomer.cookie, token)).toMatchObject(invalidInvitationError)
  expect(await getInvitationsByToken(token)).toEqual([])
})
