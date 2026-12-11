import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {
  getOrgMembership,
  getSocketToken,
  sendOverSocket,
  sendPublic,
  signUp,
  subscribeToNotifications
} from './common'

const VIEWER_TEAMS_QUERY = `
  query ViewerTeams {
    viewer {
      teams {
        id
        sortOrder
      }
    }
  }
`

const JOIN_TEAM_MUTATION = `
  mutation JoinTeam($teamId: ID!) {
    joinTeam(teamId: $teamId) {
      team {
        id
      }
    }
  }
`

const toCookieHeader = (setCookie: string) => {
  const token = setCookie.split('__Host-Http-authToken=')[1]?.split(';')[0]
  return `__Host-Http-authToken=${token}`
}

const addPublicTeam = async (owner: {cookie: string; orgId: string}): Promise<string> => {
  const publicTeam = await sendPublic({
    query: `
      mutation AddTeam($newTeam: NewTeamInput!) {
        addTeam(newTeam: $newTeam) {
          team {
            id
          }
        }
      }
    `,
    variables: {newTeam: {name: 'Public team', orgId: owner.orgId, isPublic: true}},
    cookie: owner.cookie
  })
  expect(publicTeam.errors).toBeUndefined()
  return publicTeam.data.addTeam.team.id
}

type TeamEventMessage = {
  payload?: {data?: {teamSubscription?: {JoinTeamPayload?: {teamMember?: {userId: string}}}}}
}

const openStaleSocket = (cookie: string) =>
  subscribeToNotifications(
    getSocketToken(cookie),
    'subscription JoinTeamNotifications { notificationSubscription { fieldName } }'
  )

test('Joining a public team over HTTP sets a cookie that is on the team', async () => {
  const [owner, joiner] = await Promise.all([signUp(), signUp()])

  const publicTeamId = await addPublicTeam(owner)

  const invited = await sendPublic({
    query: `
      mutation InviteToTeam($teamId: ID!, $invitees: [Email!]!) {
        inviteToTeam(teamId: $teamId, invitees: $invitees) {
          invitees {
            status
          }
        }
      }
    `,
    variables: {teamId: owner.teamId, invitees: [joiner.email]},
    cookie: owner.cookie
  })
  expect(invited.errors).toBeUndefined()
  const invitation = await getKysely()
    .selectFrom('TeamInvitation')
    .select('token')
    .where('teamId', '=', owner.teamId)
    .where('email', '=', joiner.email)
    .executeTakeFirstOrThrow()
  const accepted = await sendPublic({
    query: `
      mutation AcceptTeamInvitation($invitationToken: ID!) {
        acceptTeamInvitation(invitationToken: $invitationToken) {
          team {
            id
          }
        }
      }
    `,
    variables: {invitationToken: invitation.token},
    cookie: joiner.cookie
  })
  expect(accepted.errors).toBeUndefined()
  const orgMemberCookie = toCookieHeader(accepted.cookie)

  const joinResponse = await sendPublic({
    query: JOIN_TEAM_MUTATION,
    variables: {teamId: publicTeamId},
    cookie: orgMemberCookie
  })
  expect(joinResponse.errors).toBeUndefined()
  expect(joinResponse.data.joinTeam.team.id).toBe(publicTeamId)

  const teams = await sendPublic({
    query: VIEWER_TEAMS_QUERY,
    cookie: joinResponse.cookie ? toCookieHeader(joinResponse.cookie) : orgMemberCookie
  })
  expect(teams.errors).toBeUndefined()
  expect(teams.data.viewer.teams).toContainEqual(expect.objectContaining({id: publicTeamId}))
})

test('Nobody can join an archived public team', async () => {
  const [owner, joiner] = await Promise.all([signUp(), signUp()])
  const {orgId, teamId} = owner
  const {userId, cookie} = joiner
  const pg = getKysely()
  await pg.insertInto('OrganizationUser').values({id: generateUID(), orgId, userId}).execute()
  await pg
    .updateTable('Team')
    .set({isArchived: true, isPublic: true})
    .where('id', '=', teamId)
    .execute()

  const joinResponse = await sendPublic({query: JOIN_TEAM_MUTATION, variables: {teamId}, cookie})

  expect(joinResponse).toMatchObject({
    data: null,
    errors: [{message: 'Team not found', extensions: {code: 'NOT_FOUND'}}]
  })
  expect(await getOrgMembership(userId, orgId)).toEqual({isOnOrg: true, teamIds: []})
})

test('A lead who joins their team from a socket opened before they made it stays its lead', async () => {
  const owner = await signUp()
  const notifications = await openStaleSocket(owner.cookie)
  const publicTeamId = await addPublicTeam(owner)

  const joinResponse = await sendOverSocket(notifications, JOIN_TEAM_MUTATION, {
    teamId: publicTeamId
  })
  notifications.socket.close()

  expect(joinResponse.errors).toBeUndefined()
  expect(joinResponse.data.joinTeam.team.id).toBe(publicTeamId)
  const ownerMembership = await getKysely()
    .selectFrom('TeamMember')
    .select(['isLead', 'isNotRemoved'])
    .where('id', '=', TeamMemberId.join(publicTeamId, owner.userId))
    .executeTakeFirstOrThrow()
  expect(ownerMembership).toEqual({isLead: true, isNotRemoved: true})
})

test('A lead who joins their team again from a stale socket tells no teammate they joined', async () => {
  const [owner, teammate, latecomer] = await Promise.all([signUp(), signUp(), signUp()])
  const ownerSocket = await openStaleSocket(owner.cookie)
  const publicTeamId = await addPublicTeam(owner)
  await getKysely()
    .insertInto('OrganizationUser')
    .values(
      [teammate, latecomer].map(({userId}) => ({id: generateUID(), orgId: owner.orgId, userId}))
    )
    .execute()
  const teammateJoin = await sendPublic({
    query: JOIN_TEAM_MUTATION,
    variables: {teamId: publicTeamId},
    cookie: teammate.cookie
  })
  expect(teammateJoin.errors).toBeUndefined()
  const teammateSocket = await subscribeToNotifications(
    getSocketToken(teammateJoin.cookie),
    'subscription JoinTeamEvents { teamSubscription { fieldName JoinTeamPayload { teamMember { userId } } } }'
  )
  const joinedUserIdOf = (message: TeamEventMessage) =>
    message.payload?.data?.teamSubscription?.JoinTeamPayload?.teamMember?.userId

  const ownerJoin = await sendOverSocket(ownerSocket, JOIN_TEAM_MUTATION, {teamId: publicTeamId})
  ownerSocket.socket.close()
  expect(ownerJoin.errors).toBeUndefined()
  const latecomerJoin = await sendPublic({
    query: JOIN_TEAM_MUTATION,
    variables: {teamId: publicTeamId},
    cookie: latecomer.cookie
  })
  expect(latecomerJoin.errors).toBeUndefined()
  await teammateSocket.waitFor((message) => joinedUserIdOf(message) === latecomer.userId)
  teammateSocket.socket.close()

  expect(teammateSocket.messages.map(joinedUserIdOf).filter(Boolean)).toEqual([latecomer.userId])
})
