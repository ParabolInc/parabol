import getKysely from '../postgres/getKysely'
import {acceptTeamInvitation, sendPublic, signUp} from './common'

const ACCEPT_TEAM_INVITATION_MUTATION = `
  mutation AcceptTeamInvitation($invitationToken: ID!) {
    acceptTeamInvitation(invitationToken: $invitationToken) {
      teamMember {
        team {
          teamLead {
            id
          }
        }
      }
    }
  }
`

const leaveTeam = async (member: {cookie: string; userId: string}, teamId: string) => {
  const removeTeamMemberRes = await sendPublic({
    query: `
      mutation RemoveTeamMember($teamId: ID!, $userId: ID!) {
        removeTeamMember(teamId: $teamId, userId: $userId) {
          __typename
        }
      }
    `,
    variables: {teamId, userId: member.userId},
    cookie: member.cookie
  })
  expect(removeTeamMemberRes.errors).toBeUndefined()
}

const getTeam = async (teamId: string) => {
  const pg = getKysely()
  const [team, activeMembers] = await Promise.all([
    pg.selectFrom('Team').select('isArchived').where('id', '=', teamId).executeTakeFirstOrThrow(),
    pg
      .selectFrom('TeamMember')
      .select('userId')
      .where('teamId', '=', teamId)
      .where('isNotRemoved', '=', true)
      .execute()
  ])
  return {...team, activeMembers}
}

test('An invitation to a team its last member left is expired, and nobody joins the archived team', async () => {
  const [owner, invitee] = await Promise.all([signUp(), signUp()])
  const {teamId} = owner
  const inviteToTeamRes = await sendPublic({
    query: `
      mutation InviteToTeam($teamId: ID!, $invitees: [Email!]!) {
        inviteToTeam(teamId: $teamId, invitees: $invitees) {
          __typename
        }
      }
    `,
    variables: {teamId, invitees: [invitee.email]},
    cookie: owner.cookie
  })
  expect(inviteToTeamRes.errors).toBeUndefined()
  const {token} = await getKysely()
    .selectFrom('TeamInvitation')
    .select('token')
    .where('teamId', '=', teamId)
    .where('email', '=', invitee.email)
    .executeTakeFirstOrThrow()
  await leaveTeam(owner, teamId)

  const verifiedInvitationRes = await sendPublic({
    query: `
      query VerifiedInvitation($token: ID!) {
        verifiedInvitation(token: $token) {
          errorType
        }
      }
    `,
    variables: {token},
    cookie: invitee.cookie
  })
  const acceptTeamInvitationRes = await sendPublic({
    query: ACCEPT_TEAM_INVITATION_MUTATION,
    variables: {invitationToken: token},
    cookie: invitee.cookie
  })

  expect(acceptTeamInvitationRes.errors).toEqual([
    expect.objectContaining({
      message: 'The invitation has expired',
      extensions: expect.objectContaining({code: 'CONFLICT'})
    })
  ])
  expect(verifiedInvitationRes.data.verifiedInvitation.errorType).toBe('expired')
  expect(await getTeam(teamId)).toEqual({isArchived: true, activeMembers: []})
  const inviteeOrgUser = await getKysely()
    .selectFrom('OrganizationUser')
    .select('id')
    .where('orgId', '=', owner.orgId)
    .where('userId', '=', invitee.userId)
    .executeTakeFirst()
  expect(inviteeOrgUser).toBeUndefined()
})

test("A team's invitation link stops working once its last member leaves", async () => {
  const [owner, joiner] = await Promise.all([signUp(), signUp()])
  const {teamId} = owner
  const massInvitationRes = await sendPublic({
    query: `
      query MassInvitation($teamId: ID!) {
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
    cookie: owner.cookie
  })
  expect(massInvitationRes.errors).toBeUndefined()
  const invitationToken: string = massInvitationRes.data.viewer.team.massInvitation.id
  await leaveTeam(owner, teamId)

  const acceptTeamInvitationRes = await sendPublic({
    query: ACCEPT_TEAM_INVITATION_MUTATION,
    variables: {invitationToken},
    cookie: joiner.cookie
  })

  expect(acceptTeamInvitationRes.errors).toEqual([
    expect.objectContaining({
      message: 'The invitation is not valid',
      extensions: expect.objectContaining({code: 'NOT_FOUND'})
    })
  ])
  expect(await getTeam(teamId)).toEqual({isArchived: true, activeMembers: []})
  const invitations = await getKysely()
    .selectFrom('TeamInvitation')
    .select('id')
    .where('teamId', '=', teamId)
    .execute()
  expect(invitations).toEqual([])
})

test('Nobody can join a public team once its last member leaves', async () => {
  const [owner, orgMember] = await Promise.all([signUp(), signUp()])
  const [addTeamRes, inviteToTeamRes] = await Promise.all([
    sendPublic({
      query: `
        mutation AddTeam($newTeam: NewTeamInput!) {
          addTeam(newTeam: $newTeam) {
            team {
              id
            }
          }
        }
      `,
      variables: {
        newTeam: {name: `Public team ${Date.now()}`, orgId: owner.orgId, isPublic: true}
      },
      cookie: owner.cookie
    }),
    sendPublic({
      query: `
        mutation InviteToTeam($teamId: ID!, $invitees: [Email!]!) {
          inviteToTeam(teamId: $teamId, invitees: $invitees) {
            __typename
          }
        }
      `,
      variables: {teamId: owner.teamId, invitees: [orgMember.email]},
      cookie: owner.cookie
    })
  ])
  expect(addTeamRes.errors).toBeUndefined()
  expect(inviteToTeamRes.errors).toBeUndefined()
  const publicTeamId: string = addTeamRes.data.addTeam.team.id
  const joiner = await acceptTeamInvitation(owner.teamId, orgMember)
  await leaveTeam(owner, publicTeamId)

  const joinTeamRes = await sendPublic({
    query: `
      mutation JoinTeam($teamId: ID!) {
        joinTeam(teamId: $teamId) {
          team {
            teamLead {
              id
            }
          }
        }
      }
    `,
    variables: {teamId: publicTeamId},
    cookie: joiner.cookie
  })

  expect(joinTeamRes.errors).toEqual([
    expect.objectContaining({
      message: 'The team has been archived',
      extensions: expect.objectContaining({code: 'CONFLICT'})
    })
  ])
  expect(await getTeam(publicTeamId)).toEqual({isArchived: true, activeMembers: []})
})
