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

// a socket that never closes, or an event that never comes, fails here instead of at jest's timeout
const SOCKET_WAIT_MS = 1000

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

const openSessionSocket = async (token: string) => {
  const sessionSocket = await subscribeToNotifications(token, NOTIFICATION_SUBSCRIPTION)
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

test('Signing out everywhere else closes the socket of an old session, and the session that asked keeps its own', async () => {
  const {userId, teamId} = await signUp()
  const currentSession = new AuthToken({sub: userId, tms: [teamId]})
  const currentSessionToken = encodeAuthToken(currentSession)
  const oldSessionToken = encodeAuthToken({...currentSession, iat: currentSession.iat - 60})
  const oldSessionSocket = await openSessionSocket(oldSessionToken)
  const currentSessionSocket = await openSessionSocket(currentSessionToken)
  const oldSessionSocketClosed = new Promise<CloseEvent>((resolve) =>
    oldSessionSocket.socket.addEventListener('close', resolve)
  )

  const ended = await sendOverSocket(currentSessionSocket, INVALIDATE_SESSIONS)
  expect(ended.errors).toBeUndefined()
  const {code} = await failAfterSocketWait(oldSessionSocketClosed, 'close of the old socket')
  expect(code).toBe(4403)
  expect(oldSessionSocket.messages.filter(({type}) => type === 'error')).toEqual([
    {
      id: '1',
      type: 'error',
      payload: [{message: 'Session invalidated', extensions: {code: 'SESSION_INVALIDATED'}}]
    }
  ])
  const messageCountAtClose = oldSessionSocket.messages.length

  const renamed = await sendPublic({
    query: UPDATE_TEAM_NAME,
    variables: {updatedTeam: {id: teamId, name: `Renamed ${teamId}`.slice(0, 50)}},
    bearerToken: currentSessionToken
  })
  expect(renamed.errors).toBeUndefined()
  await failAfterSocketWait(
    currentSessionSocket.waitFor(({id, type}) => id === TEAM_SUBSCRIPTION_ID && type === 'next'),
    'team event on the socket that asked'
  )
  expect(oldSessionSocket.messages).toHaveLength(messageCountAtClose)
  expect(oldSessionSocket.messages.map(({id}) => id)).not.toContain(TEAM_SUBSCRIPTION_ID)
  expect(currentSessionSocket.socket.readyState).toBe(WebSocket.OPEN)
  currentSessionSocket.socket.close()
})
