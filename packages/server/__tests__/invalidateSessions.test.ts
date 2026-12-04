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

const isSessionEndedMessage = ({type, payload}: SocketMessage) =>
  type === 'error' ||
  payload?.data?.notificationSubscription?.fieldName === 'InvalidateSessionsPayload'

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

test('Signing out everywhere else closes an old session’s socket, and leaves the caller’s and newer sessions’ open', async () => {
  const {teamId, oldSessionToken, currentSessionToken, newerSessionToken} = await setUpSessions()
  const oldSessionSocket = await openSessionSocket(oldSessionToken)
  const newerSessionSocket = await openSessionSocket(newerSessionToken)
  const currentSessionSocket = await openSessionSocket(currentSessionToken)
  const oldSessionSocketClose = watchClose(oldSessionSocket)

  const invalidateSessionsResult = await sendOverSocket(currentSessionSocket, INVALIDATE_SESSIONS)
  expect(invalidateSessionsResult.errors).toBeUndefined()
  await renameTeam(teamId, currentSessionToken)
  await failAfterSocketWait(
    Promise.all([
      currentSessionSocket.waitFor(isTeamEvent),
      newerSessionSocket.waitFor(isTeamEvent)
    ]),
    'team event on the sessions that stay'
  )

  const {code} = await failAfterSocketWait(oldSessionSocketClose, 'close of the old socket')
  expect(code).toBe(4403)
  expect(oldSessionSocket.messages.filter(isTeamEvent)).toEqual([])
  // the socket closes from whichever comes first, the notification or every server re-checking the user's sockets
  expect([[], [SESSION_INVALIDATED_FRAME]]).toContainEqual(
    oldSessionSocket.messages.filter(({type}) => type === 'error')
  )
  expect(newerSessionSocket.messages.filter(isSessionEndedMessage)).toEqual([])
  expect(newerSessionSocket.socket.readyState).toBe(WebSocket.OPEN)
  expect(currentSessionSocket.socket.readyState).toBe(WebSocket.OPEN)
  newerSessionSocket.socket.close()
  currentSessionSocket.socket.close()
})

test('An old session’s socket that holds only a team subscription closes when its session ends', async () => {
  const {teamId, oldSessionToken, currentSessionToken} = await setUpSessions()
  const oldSessionSocket = await subscribeToNotifications(oldSessionToken, TEAM_SUBSCRIPTION)
  const currentSessionSocket = await openSessionSocket(currentSessionToken)
  const oldSessionSocketClose = watchClose(oldSessionSocket)

  const invalidateSessionsResult = await sendPublic({
    query: INVALIDATE_SESSIONS,
    bearerToken: currentSessionToken
  })
  expect(invalidateSessionsResult.errors).toBeUndefined()
  await renameTeam(teamId, currentSessionToken)
  await failAfterSocketWait(
    currentSessionSocket.waitFor(isTeamEvent),
    'team event on the session that stays'
  )

  const {code} = await failAfterSocketWait(oldSessionSocketClose, 'close of the old socket')
  expect(code).toBe(4403)
  expect(oldSessionSocket.messages.filter(({type}) => type === 'next')).toEqual([])
  expect(currentSessionSocket.messages.filter(isSessionEndedMessage)).toEqual([])
  expect(currentSessionSocket.socket.readyState).toBe(WebSocket.OPEN)
  currentSessionSocket.socket.close()
})
