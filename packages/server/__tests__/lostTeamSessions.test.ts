import crypto from 'crypto'
import http from 'http'
import https from 'https'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {revokeTeamAccess} from '../utils/blacklistJWT'
import getPubSub from '../utils/getPubSub'
import getRedis from '../utils/getRedis'
import getVerifiedAuthToken from '../utils/getVerifiedAuthToken'
import {
  acceptTeamInvitation,
  createPatBearerToken,
  getTestEmail,
  HOST,
  PROTOCOL,
  sendIntranet,
  sendPublic,
  signUp
} from './common'
import {type Auth, send, type TestUser, tokenFor} from './notificationFixtures'

// each test signs people up and runs several invitation and removal flows
jest.setTimeout(30_000)

afterAll(async () => {
  const {publisher, subscriber} = getPubSub()
  await Promise.all([publisher.quit(), subscriber.quit(), getRedis().quit()])
  await getKysely().destroy()
})

const TEAM = `
  query LostTeamSessionTeam($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        id
      }
    }
  }
`

const INVITE_LINK = `
  query LostTeamSessionInviteLink($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        massInvitation {
          id
        }
      }
    }
  }
`

const CREATE_TASK = `
  mutation LostTeamSessionCreateTask($newTask: CreateTaskInput!) {
    createTask(newTask: $newTask) {
      task {
        id
      }
    }
  }
`

const INVITE_TO_TEAM = `
  mutation LostTeamSessionInviteToTeam($teamId: ID!, $invitees: [Email!]!) {
    inviteToTeam(teamId: $teamId, invitees: $invitees) {
      __typename
    }
  }
`

const ACCEPT_TEAM_INVITATION = `
  mutation LostTeamSessionAcceptTeamInvitation($invitationToken: ID!) {
    acceptTeamInvitation(invitationToken: $invitationToken) {
      team {
        id
      }
    }
  }
`

const REMOVE_TEAM_MEMBER = `
  mutation LostTeamSessionRemoveTeamMember($teamId: ID!, $userId: ID!) {
    removeTeamMember(teamId: $teamId, userId: $userId) {
      __typename
    }
  }
`

const REMOVE_ORG_USERS = `
  mutation LostTeamSessionRemoveOrgUsers($orgId: ID!, $userIds: [ID!]!) {
    removeOrgUsers(orgId: $orgId, userIds: $userIds) {
      __typename
    }
  }
`

const ARCHIVE_TEAM = `
  mutation LostTeamSessionArchiveTeam($teamId: ID!) {
    archiveTeam(teamId: $teamId) {
      __typename
    }
  }
`

const ARCHIVE_ORGANIZATION = `
  mutation LostTeamSessionArchiveOrganization($orgId: ID!) {
    archiveOrganization(orgId: $orgId) {
      __typename
    }
  }
`

const ADD_TEAM = `
  mutation LostTeamSessionAddTeam($newTeam: NewTeamInput!, $invitees: [Email!]) {
    addTeam(newTeam: $newTeam, invitees: $invitees) {
      team {
        id
      }
    }
  }
`

const ADD_ORG = `
  mutation LostTeamSessionAddOrg($newTeam: NewTeamInput!, $orgName: String!) {
    addOrg(newTeam: $newTeam, orgName: $orgName) {
      team {
        id
      }
    }
  }
`

const JOIN_TEAM = `
  mutation LostTeamSessionJoinTeam($teamId: ID!) {
    joinTeam(teamId: $teamId) {
      team {
        id
      }
    }
  }
`

const JOIN_TEAM_AND_CREATE_TASK = `
  mutation LostTeamSessionJoinTeamAndCreateTask($teamId: ID!, $newTask: CreateTaskInput!) {
    joinTeam(teamId: $teamId) {
      team {
        id
      }
    }
    createTask(newTask: $newTask) {
      task {
        id
      }
    }
  }
`

const VIEWER_TEAMS = `
  query LostTeamSessionViewerTeams {
    viewer {
      teams {
        id
      }
    }
  }
`

const TEAMS_INCLUDING_ARCHIVED = `
  query LostTeamSessionTeamsIncludingArchived {
    viewer {
      teams(includeArchived: true) {
        id
        teamLead {
          userId
        }
      }
    }
  }
`

const SET_ORG_USER_ROLE = `
  mutation LostTeamSessionSetOrgUserRole($orgId: ID!, $userId: ID!, $role: OrgUserRole) {
    setOrgUserRole(orgId: $orgId, userId: $userId, role: $role) {
      __typename
    }
  }
`

const UPLOAD_USER_ASSET = `
  mutation LostTeamSessionUploadUserAsset($file: File!, $scope: AssetScopeEnum!, $scopeKey: ID!) {
    uploadUserAsset(file: $file, scope: $scope, scopeKey: $scopeKey) {
      url
    }
  }
`

const SERVER_COOKIE = '__Host-Http-authToken='
const tokenOf = (cookie: string) => cookie.split(SERVER_COOKIE)[1]!.split(';')[0]!
const teamIdsInCookie = (setCookie: string) => getVerifiedAuthToken(tokenOf(setCookie))?.tms

const FULL_ACCESS = {canRead: true, canMakeInviteLink: true, canCreateTask: true, canInvite: true}
const NO_ACCESS = {canRead: false, canMakeInviteLink: false, canCreateTask: false, canInvite: false}

// what a session can do with a team: read it, make an invite link for it, add a task to it and invite someone to it
const getTeamAccess = async (auth: Auth, teamId: string) => {
  const [team, inviteLink, task, invitation] = await Promise.all([
    sendPublic({query: TEAM, variables: {teamId}, ...auth}),
    sendPublic({query: INVITE_LINK, variables: {teamId}, ...auth}),
    sendPublic({query: CREATE_TASK, variables: {newTask: {teamId, status: 'active'}}, ...auth}),
    sendPublic({query: INVITE_TO_TEAM, variables: {teamId, invitees: [getTestEmail()]}, ...auth})
  ])
  return {
    canRead: team.data?.viewer?.team?.id === teamId,
    canMakeInviteLink: !!inviteLink.data?.viewer?.team?.massInvitation?.id,
    canCreateTask: !!task.data?.createTask?.task?.id,
    canInvite: !invitation.errors && !!invitation.data?.inviteToTeam
  }
}

const inviteToTeam = (owner: TestUser, teamId: string, invitee: TestUser) =>
  send(INVITE_TO_TEAM, {teamId, invitees: [invitee.email]}, {cookie: owner.cookie})

const joinTeam = async (owner: TestUser, member: TestUser) => {
  await inviteToTeam(owner, owner.teamId, member)
  return acceptTeamInvitation(owner.teamId, member)
}

// someone who joined before gets a new invitation, so the newest one is the one to accept
const rejoinTeam = async (owner: TestUser, member: TestUser) => {
  await inviteToTeam(owner, owner.teamId, member)
  const {token} = await getKysely()
    .selectFrom('TeamInvitation')
    .select('token')
    .where('email', '=', member.email)
    .where('teamId', '=', owner.teamId)
    .where('acceptedAt', 'is', null)
    .executeTakeFirstOrThrow()
  const acceptInvitationResponse = await sendPublic({
    query: ACCEPT_TEAM_INVITATION,
    variables: {invitationToken: token},
    cookie: member.cookie
  })
  expect(acceptInvitationResponse.errors).toBeUndefined()
  return {...member, cookie: `${SERVER_COOKIE}${tokenOf(acceptInvitationResponse.cookie)}`}
}

const removeFromTeam = (owner: TestUser, teamId: string, userId: string) =>
  send(REMOVE_TEAM_MEMBER, {teamId, userId}, {cookie: owner.cookie})

// the cookie that adds a team doesn't list it, so the people to invite are invited as it's added
const addTeam = async (cookie: string, orgId: string, invitees?: string[]) => {
  const addTeamData = await send(
    ADD_TEAM,
    {newTeam: {name: `Team ${generateUID()}`, orgId, isPublic: true}, invitees},
    {cookie}
  )
  return addTeamData.addTeam.team.id as string
}

const makeBillingLeader = async (orgId: string, userId: string) => {
  const roleChange = await sendIntranet({
    query: SET_ORG_USER_ROLE,
    variables: {orgId, userId, role: 'BILLING_LEADER'}
  })
  expect(roleChange.errors).toBeUndefined()
}

// the team ids published to the person's sockets while the change runs
const getTeamIdsPublishedTo = async <T>(userId: string, change: () => Promise<T>) => {
  const subscription = await getPubSub().subscribe([
    `${SubscriptionChannel.NOTIFICATION}.${userId}`
  ])
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const readTeamIds = async (): Promise<string[] | null> => {
    const {value, done} = await subscription.next()
    if (done) return null
    const subscriptionPayload = value.rootValue.notificationSubscription
    return subscriptionPayload.fieldName === 'AuthTokenPayload'
      ? subscriptionPayload.AuthTokenPayload.tms
      : readTeamIds()
  }
  try {
    const changeResult = await change()
    const timeout = new Promise<null>((resolve) => {
      timeoutId = setTimeout(resolve, 3000, null)
    })
    return {changeResult, publishedTeamIds: await Promise.race([readTeamIds(), timeout])}
  } finally {
    clearTimeout(timeoutId)
    await subscription.return()
  }
}

const removals = [
  [
    'removed from it',
    (owner: TestUser, member: TestUser) => removeFromTeam(owner, owner.teamId, member.userId)
  ],
  [
    'leaving it',
    (owner: TestUser, member: TestUser) =>
      send(REMOVE_TEAM_MEMBER, {teamId: owner.teamId, userId: member.userId}, member)
  ]
] as const

test.each(removals)(
  'a session from before %s cannot use the team, and keeps the other teams',
  async (_, removeMember) => {
    const owner = await signUp()
    const member = await joinTeam(owner, await signUp())
    expect(await getTeamAccess(member, owner.teamId)).toEqual(FULL_ACCESS)

    await removeMember(owner, member)

    expect(await getTeamAccess(member, owner.teamId)).toEqual(NO_ACCESS)
    expect(await getTeamAccess(member, member.teamId)).toEqual(FULL_ACCESS)
  }
)

test('a session from before a removal from an organization cannot use its teams, including one archived earlier, and keeps the other teams', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const archivedTeamId = await addTeam(owner.cookie, owner.orgId, [member.email])
  const memberOnBothTeams = await acceptTeamInvitation(archivedTeamId, member)
  // archived with a direct write, so nothing records that its members' sessions lost it
  await getKysely()
    .updateTable('Team')
    .set({isArchived: true})
    .where('id', '=', archivedTeamId)
    .execute()
  expect(await getTeamAccess(memberOnBothTeams, archivedTeamId)).toMatchObject({canRead: true})

  await send(
    REMOVE_ORG_USERS,
    {orgId: owner.orgId, userIds: [member.userId]},
    {cookie: owner.cookie}
  )

  expect(await getTeamAccess(memberOnBothTeams, owner.teamId)).toEqual(NO_ACCESS)
  expect(await getTeamAccess(memberOnBothTeams, archivedTeamId)).toEqual(NO_ACCESS)
  expect(await getTeamAccess(memberOnBothTeams, member.teamId)).toEqual(FULL_ACCESS)
  const teamsAfterRemoval = await send(
    TEAMS_INCLUDING_ARCHIVED,
    {},
    {bearerToken: await tokenFor(member.userId)}
  )
  expect(teamsAfterRemoval.viewer.teams.map(({id}: {id: string}) => id)).toEqual([member.teamId])
})

test('removing the lead of an archived team from its organization leaves the team a lead that the members who stay can load', async () => {
  const lead = await signUp()
  const member = await joinTeam(lead, await signUp())
  await makeBillingLeader(lead.orgId, member.userId)
  await send(ARCHIVE_TEAM, {teamId: lead.teamId}, {cookie: lead.cookie})

  await send(REMOVE_ORG_USERS, {orgId: lead.orgId, userIds: [lead.userId]}, {cookie: member.cookie})

  const memberTeams = await sendPublic({
    query: TEAMS_INCLUDING_ARCHIVED,
    bearerToken: await tokenFor(member.userId)
  })
  expect(memberTeams.errors).toBeUndefined()
  expect(memberTeams.data.viewer.teams).toContainEqual({
    id: lead.teamId,
    teamLead: {userId: member.userId}
  })
  const leadTeams = await send(
    TEAMS_INCLUDING_ARCHIVED,
    {},
    {bearerToken: await tokenFor(lead.userId)}
  )
  expect(leadTeams.viewer.teams.map(({id}: {id: string}) => id)).not.toContain(lead.teamId)
})

test('a session from before a team is archived cannot use it, and keeps the other teams', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())

  await send(ARCHIVE_TEAM, {teamId: owner.teamId}, {cookie: owner.cookie})

  expect(await getTeamAccess(member, owner.teamId)).toEqual(NO_ACCESS)
  expect(await getTeamAccess(member, member.teamId)).toEqual(FULL_ACCESS)
})

test('joining a public team after it was archived does not give a session from before the archive the team back', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  await send(ARCHIVE_TEAM, {teamId: owner.teamId}, {cookie: owner.cookie})

  await sendPublic({query: JOIN_TEAM, variables: {teamId: owner.teamId}, cookie: member.cookie})

  expect(await getTeamAccess(member, owner.teamId)).toEqual(NO_ACCESS)
})

test('an access token cannot use a team once it is archived', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const accessToken = await createPatBearerToken(
    member.cookie,
    ['USERS_READ', 'TEAMS_READ', 'TASKS_WRITE'],
    {grantedOrgIds: null, grantedTeamIds: null, grantedPageIds: null}
  )
  expect(await getTeamAccess({bearerToken: accessToken}, owner.teamId)).toMatchObject({
    canRead: true,
    canCreateTask: true
  })

  // archived with a direct write, so only the access token's own team list can keep it off the team
  await getKysely()
    .updateTable('Team')
    .set({isArchived: true})
    .where('id', '=', owner.teamId)
    .execute()

  expect(await getTeamAccess({bearerToken: accessToken}, owner.teamId)).toMatchObject({
    canRead: false,
    canCreateTask: false
  })
  expect(await getTeamAccess({bearerToken: accessToken}, member.teamId)).toMatchObject({
    canRead: true,
    canCreateTask: true
  })
})

test('an access token that joins an archived team cannot use it in the same request', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const accessToken = await createPatBearerToken(
    member.cookie,
    ['USERS_READ', 'TEAMS_READ', 'TEAMS_WRITE', 'TASKS_WRITE'],
    {grantedOrgIds: null, grantedTeamIds: null, grantedPageIds: null}
  )
  await send(ARCHIVE_TEAM, {teamId: owner.teamId}, {cookie: owner.cookie})

  const joinAndCreateResponse = await sendPublic({
    query: JOIN_TEAM_AND_CREATE_TASK,
    variables: {teamId: owner.teamId, newTask: {teamId: owner.teamId, status: 'active'}},
    bearerToken: accessToken
  })

  expect(joinAndCreateResponse.data?.createTask?.task?.id).toBeUndefined()
})

test('a session from before an organization is archived cannot use its teams, and keeps the other teams', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())

  await send(ARCHIVE_ORGANIZATION, {orgId: owner.orgId}, {cookie: owner.cookie})

  expect(await getTeamAccess(member, owner.teamId)).toEqual(NO_ACCESS)
  expect(await getTeamAccess(member, member.teamId)).toEqual(FULL_ACCESS)
})

test('someone who rejoins a team right after leaving it can use it from their earlier session and from the new one', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  await removeFromTeam(owner, owner.teamId, member.userId)
  expect(await getTeamAccess(member, owner.teamId)).toEqual(NO_ACCESS)

  const rejoinedMember = await rejoinTeam(owner, member)

  expect(await getTeamAccess(member, owner.teamId)).toEqual(FULL_ACCESS)
  expect(await getTeamAccess(rejoinedMember, owner.teamId)).toEqual(FULL_ACCESS)
})

// each joins or creates a team with a cookie that still lists a team its person lost, and returns the new team
const newTeamCases = [
  [
    'adding an organization',
    async (_owner: TestUser, member: TestUser) => {
      const addOrgResponse = await sendPublic({
        query: ADD_ORG,
        variables: {
          newTeam: {name: `Team ${generateUID()}`, orgId: '', isPublic: false},
          orgName: `Org ${generateUID()}`
        },
        cookie: member.cookie
      })
      return {response: addOrgResponse, newTeamId: addOrgResponse.data?.addOrg?.team?.id as string}
    }
  ],
  [
    'adding a team',
    async (_owner: TestUser, member: TestUser) => {
      const addTeamResponse = await sendPublic({
        query: ADD_TEAM,
        variables: {newTeam: {name: `Team ${generateUID()}`, orgId: member.orgId, isPublic: false}},
        cookie: member.cookie
      })
      return {
        response: addTeamResponse,
        newTeamId: addTeamResponse.data?.addTeam?.team?.id as string
      }
    }
  ],
  [
    'joining a public team',
    async (owner: TestUser, member: TestUser) => {
      const publicTeamId = await addTeam(owner.cookie, owner.orgId)
      const joinTeamResponse = await sendPublic({
        query: JOIN_TEAM,
        variables: {teamId: publicTeamId},
        cookie: member.cookie
      })
      return {response: joinTeamResponse, newTeamId: publicTeamId}
    }
  ],
  [
    'accepting an invitation',
    async (owner: TestUser, member: TestUser) => {
      const invitingTeamId = await addTeam(owner.cookie, owner.orgId, [member.email])
      const {token} = await getKysely()
        .selectFrom('TeamInvitation')
        .select('token')
        .where('email', '=', member.email)
        .where('teamId', '=', invitingTeamId)
        .executeTakeFirstOrThrow()
      const acceptInvitationResponse = await sendPublic({
        query: ACCEPT_TEAM_INVITATION,
        variables: {invitationToken: token},
        cookie: member.cookie
      })
      return {response: acceptInvitationResponse, newTeamId: invitingTeamId}
    }
  ]
] as const

test.each(newTeamCases)(
  'the new cookie and the token sent to the sockets after %s leave out a team the person lost',
  async (_, joinNewTeam) => {
    const owner = await signUp()
    const member = await joinTeam(owner, await signUp())
    await removeFromTeam(owner, owner.teamId, member.userId)

    const {changeResult, publishedTeamIds} = await getTeamIdsPublishedTo(member.userId, () =>
      joinNewTeam(owner, member)
    )

    const {response, newTeamId} = changeResult
    expect(response.errors).toBeUndefined()
    expect(teamIdsInCookie(response.cookie)?.sort()).toEqual([member.teamId, newTeamId].sort())
    expect(publishedTeamIds?.sort()).toEqual([member.teamId, newTeamId].sort())
  }
)

test('an access token limited to one organization adds a team there without changing what the browser can use, and stays limited', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const limitedToken = await createPatBearerToken(
    member.cookie,
    ['USERS_READ', 'TEAMS_READ', 'TEAMS_WRITE'],
    // like the client's grants for a token limited to an organization; no team list would grant every team
    {grantedOrgIds: [member.orgId], grantedTeamIds: [], grantedPageIds: null}
  )

  const {changeResult: addTeamResponse, publishedTeamIds} = await getTeamIdsPublishedTo(
    member.userId,
    () =>
      sendPublic({
        query: ADD_TEAM,
        variables: {newTeam: {name: `Team ${generateUID()}`, orgId: member.orgId, isPublic: false}},
        bearerToken: limitedToken
      })
  )

  expect(addTeamResponse.errors).toBeUndefined()
  expect(addTeamResponse.cookie).toBeUndefined()
  const newTeamId = addTeamResponse.data.addTeam.team.id as string
  expect(publishedTeamIds?.sort()).toEqual([member.teamId, owner.teamId, newTeamId].sort())
  expect(await getTeamAccess(member, owner.teamId)).toEqual(FULL_ACCESS)
  const tokenTeams = await send(VIEWER_TEAMS, {}, {bearerToken: limitedToken})
  expect(tokenTeams.viewer.teams.map(({id}: {id: string}) => id).sort()).toEqual(
    [member.teamId, newTeamId].sort()
  )
})

const uploadTeamAsset = async (cookie: string, teamId: string) => {
  const uploadResponse = await sendPublic({
    query: UPLOAD_USER_ASSET,
    variables: {file: null, scope: 'Team', scopeKey: teamId},
    uploadables: {file: new File(['hello'], 'notes.txt', {type: 'text/plain'})},
    cookie
  })
  expect(uploadResponse.errors).toBeUndefined()
  return new URL(uploadResponse.data.uploadUserAsset.url, `${PROTOCOL}://${HOST}`).pathname
}

const fetchAsset = (path: string, headers: Record<string, string>) =>
  fetch(`${PROTOCOL}://${HOST}${path}`, {headers, redirect: 'manual'})

test('an asset request with a session from before someone left a team, by cookie or by bearer token, gets the placeholder instead of the team’s files', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const [lostTeamAsset, keptTeamAsset] = await Promise.all([
    uploadTeamAsset(owner.cookie, owner.teamId),
    uploadTeamAsset(member.cookie, member.teamId)
  ])
  const earlierSessions: Record<string, string>[] = [
    {cookie: member.cookie},
    {authorization: `Bearer ${tokenOf(member.cookie)}`}
  ]
  for (const headers of earlierSessions) {
    expect((await fetchAsset(lostTeamAsset, headers)).status).toBe(307)
  }

  await removeFromTeam(owner, owner.teamId, member.userId)

  for (const headers of earlierSessions) {
    const lostTeamResponse = await fetchAsset(lostTeamAsset, headers)
    expect(lostTeamResponse.status).toBe(200)
    expect(lostTeamResponse.headers.get('content-type')).toBe('image/png')
    expect((await fetchAsset(keptTeamAsset, headers)).status).toBe(307)
  }
})

// the cookie the server sets when a GraphQL socket opens, like a browser tab's
const getCookieSetOnSocketOpen = (cookie: string) =>
  new Promise<string | null>((resolve, reject) => {
    const {request} = PROTOCOL === 'https' ? https : http
    const handshake = request(`${PROTOCOL}://${HOST}/`, {
      headers: {
        connection: 'Upgrade',
        upgrade: 'websocket',
        'sec-websocket-key': crypto.randomBytes(16).toString('base64'),
        'sec-websocket-version': '13',
        'sec-websocket-protocol': 'graphql-transport-ws',
        cookie
      }
    })
    handshake.on('upgrade', ({headers}, socket) => {
      socket.destroy()
      resolve(headers['set-cookie']?.find((value) => value.startsWith(SERVER_COOKIE)) ?? null)
    })
    handshake.on('response', () => {
      handshake.destroy()
      resolve(null)
    })
    handshake.on('error', reject)
    handshake.end()
  })

test('a socket opened with a session that lost a team replaces the cookie, even while the database still lists the team', async () => {
  // one team, because the upgrade also replaces a cookie that lists its teams in another order than the database
  const member = await signUp()
  const sessionCookie = `${SERVER_COOKIE}${tokenOf(member.cookie)}`
  expect(await getCookieSetOnSocketOpen(sessionCookie)).toBeNull()
  // the record a removal writes before its database change commits
  await revokeTeamAccess(member.teamId, [member.userId])

  const newCookie = await getCookieSetOnSocketOpen(sessionCookie)

  expect(newCookie).not.toBeNull()
  expect(teamIdsInCookie(newCookie!)).toEqual([member.teamId])
})
