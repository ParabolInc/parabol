import AuthToken from '../database/types/AuthToken'
import encodeAuthToken from '../utils/encodeAuthToken'
import {persistQuery, sendOverSocket, sendPublic, signUp, subscribeToNotifications} from './common'

const NOTIFICATION_SUBSCRIPTION =
  'subscription InvalidatedSessionNotifications { notificationSubscription { fieldName } }'
const TEAM_SUBSCRIPTION = 'subscription InvalidatedSessionTeam { teamSubscription { fieldName } }'
const TEAM_SUBSCRIPTION_ID = 'team'

const INVALIDATE_SESSIONS = `
  mutation InvalidateSessions {
    invalidateSessions {
      user {
        id
      }
    }
  }
`

const UPDATE_TEAM_NAME = `
  mutation UpdateTeamName($updatedTeam: UpdatedTeamInput!) {
    updateTeamName(updatedTeam: $updatedTeam) {
      team {
        id
      }
    }
  }
`

const SESSION_INVALIDATED_FRAME = {
  id: '1',
  type: 'error',
  payload: [{message: 'Session invalidated', extensions: {code: 'SESSION_INVALIDATED'}}]
}

const SOCKET_WAIT_MS = 2000

const failAfterSocketWait = <T>(promise: Promise<T>, awaitedEvent: string) => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error(`No ${awaitedEvent} within ${SOCKET_WAIT_MS}ms`)),
      SOCKET_WAIT_MS
    )
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

type SessionSocket = Awaited<ReturnType<typeof subscribeToNotifications>>
type SocketMessage = SessionSocket['messages'][number]

const subscribeToTeam = async (sessionSocket: SessionSocket) => {
  const docId = await persistQuery(TEAM_SUBSCRIPTION)
  sessionSocket.socket.send(
    JSON.stringify({
      id: TEAM_SUBSCRIPTION_ID,
      type: 'subscribe',
      payload: {query: '', docId, extensions: {ackId: TEAM_SUBSCRIPTION_ID}}
    })
  )
  await sessionSocket.waitFor(
    ({type, payload}) => type === 'ping' && payload?.ackId === TEAM_SUBSCRIPTION_ID
  )
  return sessionSocket
}

const openSessionSocket = async (token: string) =>
  subscribeToTeam(await subscribeToNotifications(token, NOTIFICATION_SUBSCRIPTION))

const watchClose = ({socket}: SessionSocket) =>
  new Promise<CloseEvent>((resolve) => socket.addEventListener('close', resolve))

const isTeamEvent = ({id, type}: SocketMessage) => id === TEAM_SUBSCRIPTION_ID && type === 'next'

const setUpSessions = async () => {
  const {userId, teamId} = await signUp()
  const oldSession = new AuthToken({sub: userId, tms: [teamId]})
  const currentSession = new AuthToken({sub: userId, tms: [teamId]})
  return {
    teamId,
    oldSessionToken: encodeAuthToken({...oldSession, iat: oldSession.iat - 60}),
    currentSessionToken: encodeAuthToken(currentSession),
    newerSessionToken: encodeAuthToken(new AuthToken({sub: userId, tms: [teamId]}))
  }
}

const renameTeam = async (teamId: string, bearerToken: string) => {
  const renameResult = await sendPublic({
    query: UPDATE_TEAM_NAME,
    variables: {updatedTeam: {id: teamId, name: `Renamed ${teamId}`.slice(0, 50)}},
    bearerToken
  })
  expect(renameResult.errors).toBeUndefined()
}

const expectToldSessionEnded = async (
  sessionSocket: SessionSocket,
  sessionSocketClose: Promise<CloseEvent>,
  sessionName: string
) => {
  const {code} = await failAfterSocketWait(sessionSocketClose, `close of the ${sessionName} socket`)
  expect(code).toBe(4403)
  expect(sessionSocket.messages.filter(({type}) => type === 'error')).toEqual([
    SESSION_INVALIDATED_FRAME
  ])
}

test('Signing out everywhere else tells every other session it ended, and keeps the caller’s socket open', async () => {
  const {teamId, oldSessionToken, currentSessionToken, newerSessionToken} = await setUpSessions()
  const oldSessionSocket = await openSessionSocket(oldSessionToken)
  const newerSessionSocket = await openSessionSocket(newerSessionToken)
  const currentSessionSocket = await openSessionSocket(currentSessionToken)
  const oldSessionSocketClose = watchClose(oldSessionSocket)
  const newerSessionSocketClose = watchClose(newerSessionSocket)

  const invalidateSessionsResult = await sendOverSocket(currentSessionSocket, INVALIDATE_SESSIONS)
  expect(invalidateSessionsResult.errors).toBeUndefined()
  await renameTeam(teamId, currentSessionToken)
  await failAfterSocketWait(
    currentSessionSocket.waitFor(isTeamEvent),
    'team event on the socket that asked'
  )

  const {code} = await failAfterSocketWait(oldSessionSocketClose, 'close of the old socket')
  expect(code).toBe(4403)
  expect(oldSessionSocket.messages.filter(isTeamEvent)).toEqual([])
  // the socket closes from whichever comes first, the notification or every server re-checking the user's sockets
  expect([[], [SESSION_INVALIDATED_FRAME]]).toContainEqual(
    oldSessionSocket.messages.filter(({type}) => type === 'error')
  )
  await expectToldSessionEnded(newerSessionSocket, newerSessionSocketClose, 'newer session')
  expect(currentSessionSocket.socket.readyState).toBe(WebSocket.OPEN)
  currentSessionSocket.socket.close()
})

test('Signing out everywhere over HTTP tells the caller’s own socket too, and closes an old socket that holds only a team subscription', async () => {
  const {teamId, oldSessionToken, currentSessionToken} = await setUpSessions()
  const oldTeamOnlySocket = await subscribeToNotifications(oldSessionToken, TEAM_SUBSCRIPTION)
  const currentTeamOnlySocket = await subscribeToNotifications(
    currentSessionToken,
    TEAM_SUBSCRIPTION
  )
  const currentSessionSocket = await openSessionSocket(currentSessionToken)
  const oldTeamOnlySocketClose = watchClose(oldTeamOnlySocket)
  const currentSessionSocketClose = watchClose(currentSessionSocket)

  const invalidateSessionsResult = await sendPublic({
    query: INVALIDATE_SESSIONS,
    bearerToken: currentSessionToken
  })
  expect(invalidateSessionsResult.errors).toBeUndefined()
  await renameTeam(teamId, currentSessionToken)
  await failAfterSocketWait(
    currentTeamOnlySocket.waitFor(({id, type}) => id === '1' && type === 'next'),
    'team event on the caller’s team-only socket'
  )

  const {code} = await failAfterSocketWait(oldTeamOnlySocketClose, 'close of the old socket')
  expect(code).toBe(4403)
  expect(oldTeamOnlySocket.messages.filter(({type}) => type === 'next')).toEqual([])
  await expectToldSessionEnded(currentSessionSocket, currentSessionSocketClose, 'caller’s')
  currentTeamOnlySocket.socket.close()
})
