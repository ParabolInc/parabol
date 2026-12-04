import ms from 'ms'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import AuthToken from '../database/types/AuthToken'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import encodeAuthToken from '../utils/encodeAuthToken'
import getVerifiedAuthToken from '../utils/getVerifiedAuthToken'
import {
  addTeammate,
  getAuthTokenFromSetCookie,
  HOST,
  PROTOCOL,
  sendOverSocket,
  sendPublic,
  signUp,
  subscribeToNotifications,
  toAuthCookie
} from './common'

const VIEWER_TEAM_QUERY = `
  query ViewerTeam($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        id
      }
    }
  }
`

const NOTIFICATION_SUBSCRIPTION =
  'subscription SessionTeams { notificationSubscription { fieldName } }'

type Credentials = {cookie: string} | {bearerToken: string}

const readTeam = (teamId: string, credentials: Credentials) =>
  sendPublic({query: VIEWER_TEAM_QUERY, variables: {teamId}, ...credentials})

const removeTeamMember = async (teamId: string, userId: string, cookie: string) => {
  const removed = await sendPublic({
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
  expect(removed.errors).toBeUndefined()
}

const addTeam = (orgId: string, cookie: string) =>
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
    variables: {newTeam: {name: `Team ${generateUID()}`, orgId, isPublic: false}},
    cookie
  })

const requestAsset = (partialPath: string, cookie: string) =>
  fetch(`${PROTOCOL}://${HOST}/assets/${partialPath}`, {headers: {cookie}, redirect: 'manual'})

const setUpRemovedTeammate = async () => {
  const lead = await signUp()
  const teammate = await addTeammate(lead.teamId)
  const oldTeamView = await readTeam(lead.teamId, {bearerToken: teammate.bearerToken})
  expect(oldTeamView.data.viewer.team).toEqual({id: lead.teamId})
  await removeTeamMember(lead.teamId, teammate.userId, lead.cookie)
  return {lead, teammate, teammateCookie: `__Host-Http-authToken=${teammate.bearerToken}`}
}

test('A teammate removed while offline cannot read the team over HTTP with their old token', async () => {
  const {lead, teammate, teammateCookie} = await setUpRemovedTeammate()
  for (const credentials of [{bearerToken: teammate.bearerToken}, {cookie: teammateCookie}]) {
    const teamView = await readTeam(lead.teamId, credentials)
    expect(teamView.data.viewer.team).toBeNull()
    expect(teamView.errors[0].extensions.code).toBe('FORBIDDEN')
  }
  const ownTeamView = await readTeam(teammate.teamId, {cookie: teammateCookie})
  expect(ownTeamView.data.viewer.team).toEqual({id: teammate.teamId})
  expect(ownTeamView.cookie).toBeUndefined()
})

test('A teammate removed while offline cannot get the team back in a new cookie', async () => {
  const {lead, teammate, teammateCookie} = await setUpRemovedTeammate()
  const added = await addTeam(teammate.orgId, teammateCookie)
  expect(added.errors).toBeUndefined()
  const {tms} = getAuthTokenFromSetCookie(added.cookie)!
  expect(tms).not.toContain(lead.teamId)
  expect(tms).toEqual(expect.arrayContaining([teammate.teamId, added.data.addTeam.team.id]))
})

test('A teammate removed while offline cannot load the team assets with their old cookie', async () => {
  const lead = await signUp()
  const teammate = await addTeammate(lead.teamId)
  const teammateCookie = `__Host-Http-authToken=${teammate.bearerToken}`
  const teamAsset = `Team/${lead.teamId}/assets/abc.png`
  expect((await requestAsset(teamAsset, teammateCookie)).status).toBe(307)
  await removeTeamMember(lead.teamId, teammate.userId, lead.cookie)
  const res = await requestAsset(teamAsset, teammateCookie)
  expect(res.status).toBe(200)
  expect(res.headers.get('Content-Type')).toBe('image/png')
  expect(res.headers.get('Location')).toBeNull()
})

test('A teammate removed while offline cannot read the team over a socket with their old token', async () => {
  const {lead, teammate} = await setUpRemovedTeammate()
  const notifications = await subscribeToNotifications(
    teammate.bearerToken,
    NOTIFICATION_SUBSCRIPTION
  )
  const teamView = await sendOverSocket(notifications, VIEWER_TEAM_QUERY, {teamId: lead.teamId})
  notifications.socket.close()
  expect(teamView.data.viewer.team).toBeNull()
  expect(teamView.errors[0].extensions.code).toBe('FORBIDDEN')
})

test('A user added to a team while offline can read it over HTTP with their old token', async () => {
  const [lead, newcomer] = await Promise.all([signUp(), signUp()])
  await getKysely()
    .insertInto('TeamMember')
    .values({
      id: TeamMemberId.join(lead.teamId, newcomer.userId),
      teamId: lead.teamId,
      userId: newcomer.userId,
      isLead: false
    })
    .execute()
  const teamView = await readTeam(lead.teamId, {cookie: newcomer.cookie})
  expect(teamView.errors).toBeUndefined()
  expect(teamView.data.viewer.team).toEqual({id: lead.teamId})
})

test('An impersonation token reaches only the current teams of the user it impersonates', async () => {
  const lead = await signUp()
  const teammate = await addTeammate(lead.teamId)
  const imposterToken = new AuthToken({
    sub: teammate.userId,
    tms: [teammate.teamId, lead.teamId],
    rol: 'impersonate',
    act: {sub: lead.userId},
    lifespan_ms: ms('2h')
  })
  const imposterCookie = toAuthCookie(imposterToken)
  await removeTeamMember(lead.teamId, teammate.userId, lead.cookie)

  const teamView = await readTeam(lead.teamId, {cookie: imposterCookie})
  expect(teamView.data.viewer.team).toBeNull()
  expect(teamView.errors[0].extensions.code).toBe('FORBIDDEN')

  const added = await addTeam(teammate.orgId, imposterCookie)
  expect(added.errors).toBeUndefined()
  const nextImposterToken = getAuthTokenFromSetCookie(added.cookie)!
  expect(nextImposterToken.tms).not.toContain(lead.teamId)
  expect(nextImposterToken).toMatchObject({
    sub: teammate.userId,
    rol: 'impersonate',
    act: {sub: lead.userId},
    exp: imposterToken.exp
  })
})

test('A session ended by signing out everywhere stays ended', async () => {
  const {userId, teamId, cookie} = await signUp()
  const oldSession = new AuthToken({sub: userId, tms: [teamId]})
  const oldSessionToken = encodeAuthToken({...oldSession, iat: oldSession.iat - 60})
  const teamView = await readTeam(teamId, {bearerToken: oldSessionToken})
  expect(teamView.data.viewer.team).toEqual({id: teamId})
  const ended = await sendPublic({
    query: `
      mutation InvalidateSessions {
        invalidateSessions {
          user {
            id
          }
        }
      }
    `,
    cookie
  })
  expect(ended.errors).toBeUndefined()
  const endedTeamView = await readTeam(teamId, {bearerToken: oldSessionToken})
  expect(endedTeamView.data).toBeNull()
  expect(endedTeamView.errors[0].extensions.code).toBe('UNAUTHENTICATED')
})

test('A mutation over HTTP returns the team member it just updated', async () => {
  const {teamId, cookie} = await signUp()
  const toggled = await sendPublic({
    query: `
      mutation ToggleTeamDrawer($teamId: ID!) {
        toggleTeamDrawer(teamId: $teamId, teamDrawerType: agenda) {
          teamMember {
            openDrawer
          }
        }
      }
    `,
    variables: {teamId},
    cookie
  })
  expect(toggled.errors).toBeUndefined()
  expect(toggled.data.toggleTeamDrawer.teamMember.openDrawer).toBe('agenda')
})

test('Refreshing the session of a removed teammate replaces their token, keeps when the session started, and ends its open sockets', async () => {
  const lead = await signUp()
  const teammate = await addTeammate(lead.teamId)
  const openSocket = await subscribeToNotifications(teammate.bearerToken, NOTIFICATION_SUBSCRIPTION)
  await removeTeamMember(lead.teamId, teammate.userId, lead.cookie)
  const refreshSessionResult = await sendPublic({
    query: 'mutation RefreshSession { refreshSession }',
    bearerToken: teammate.bearerToken
  })
  expect(refreshSessionResult.errors).toBeUndefined()
  const refreshedToken = getAuthTokenFromSetCookie(refreshSessionResult.cookie)
  const teammateSessionStart = getVerifiedAuthToken(teammate.bearerToken)?.auth_time
  expect(teammateSessionStart).toEqual(expect.any(Number))
  expect(refreshedToken?.tms).toEqual([teammate.teamId])
  expect(refreshedToken?.auth_time).toBe(teammateSessionStart)

  const oldSession = await readTeam(teammate.teamId, {bearerToken: teammate.bearerToken})
  expect(oldSession.errors[0].extensions.code).toBe('UNAUTHENTICATED')
  const oldSocket = await sendOverSocket(openSocket, VIEWER_TEAM_QUERY, {teamId: lead.teamId})
  openSocket.socket.close()
  expect(oldSocket.errors[0].extensions.code).toBe('UNAUTHENTICATED')
})
