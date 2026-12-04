import {HocuspocusProvider, HocuspocusProviderWebsocket} from '@hocuspocus/provider'
import {decode} from 'jsonwebtoken'
import {Doc} from 'yjs'
import AuthToken from '../database/types/AuthToken'
import generateUID from '../generateUID'
import encodeAuthToken from '../utils/encodeAuthToken'
import {
  addTeammate,
  createPage,
  getAuthTokenFromSetCookie,
  getViewerErrorCode,
  HOST,
  persistQuery,
  sendPublic,
  signUp,
  subscribeToNotifications,
  VIEWER_ID,
  WS_PROTOCOL
} from './common'
import {ADD_TEAM} from './notificationFixtures'

const NOTIFICATION_SUBSCRIPTION =
  'subscription InvalidatedSessionNotifications { notificationSubscription { fieldName } }'
const TEAM_SUBSCRIPTION = 'subscription InvalidatedSessionTeam { teamSubscription { fieldName } }'
const TEAM_SUBSCRIPTION_ID = 'team'
const RENEWED_SESSION_NOTIFICATIONS =
  'subscription RenewedSessionNotifications { notificationSubscription { fieldName AuthTokenPayload { id } } }'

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

const LOGIN_WITH_PASSWORD = `
  mutation EndedSessionLogin($email: ID!, $password: String!) {
    loginWithPassword(email: $email, password: $password) {
      user {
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

const isTeamOnlySocketEvent = ({id, type}: SocketMessage) => id === '1' && type === 'next'

const openTeammateSocket = async (teamId: string) => {
  const teammate = await addTeammate(teamId)
  return subscribeToNotifications(teammate.bearerToken, TEAM_SUBSCRIPTION)
}

const startSession = (
  userId: string,
  teamId: string,
  startedSecondsAgo: number,
  issuedSecondsAgo = startedSecondsAgo
) => {
  const session = new AuthToken({
    sub: userId,
    tms: [teamId],
    auth_time: Date.now() / 1000 - startedSecondsAgo
  })
  return encodeAuthToken({...session, iat: session.iat - issuedSecondsAgo})
}

const renameTeam = async (teamId: string, bearerToken: string) => {
  const renameResult = await sendPublic({
    query: UPDATE_TEAM_NAME,
    variables: {updatedTeam: {id: teamId, name: `Renamed ${teamId}`.slice(0, 50)}},
    bearerToken
  })
  expect(renameResult.errors).toBeUndefined()
}

const sendWithoutAnswer = async ({socket}: SessionSocket, query: string) => {
  const docId = await persistQuery(query)
  socket.send(JSON.stringify({id: generateUID(), type: 'subscribe', payload: {query: '', docId}}))
}

const expectEndedSocket = async (
  sessionSocket: SessionSocket,
  sessionSocketClose: Promise<CloseEvent>,
  sessionName: string
) => {
  const {code} = await failAfterSocketWait(sessionSocketClose, `close of the ${sessionName} socket`)
  expect(code).toBe(4403)
  expect(sessionSocket.messages.filter(isTeamEvent)).toEqual([])
  expect([[], [SESSION_INVALIDATED_FRAME]]).toContainEqual(
    sessionSocket.messages.filter(({type}) => type === 'error')
  )
}

const openPageSocket = (token: string, pageId: string) =>
  new Promise<string>((resolve) => {
    const websocketProvider = new HocuspocusProviderWebsocket({
      url: `${WS_PROTOCOL}://${HOST}/yjs?token=${token}`
    })
    const finish = (outcome: string) => {
      provider.destroy()
      websocketProvider.destroy()
      resolve(outcome)
    }
    const provider = new HocuspocusProvider({
      websocketProvider,
      name: pageId,
      document: new Doc(),
      onSynced: () => finish('synced'),
      onAuthenticationFailed: ({reason}) => finish(reason)
    })
    provider.attach()
  })

test('Signing out everywhere ends every session of the user, the caller’s own included, and closes each of their sockets', async () => {
  const {userId, teamId} = await signUp()
  const teammateSocket = await openTeammateSocket(teamId)
  const oldSessionToken = startSession(userId, teamId, 60)
  const renewedSessionToken = startSession(userId, teamId, 90, 10)
  const callerSessionToken = startSession(userId, teamId, 30)
  const oldSessionSocket = await openSessionSocket(oldSessionToken)
  const renewedSessionSocket = await openSessionSocket(renewedSessionToken)
  const callerSessionSocket = await openSessionSocket(callerSessionToken)
  const oldSessionSocketClose = watchClose(oldSessionSocket)
  const renewedSessionSocketClose = watchClose(renewedSessionSocket)
  const callerSessionSocketClose = watchClose(callerSessionSocket)

  await sendWithoutAnswer(callerSessionSocket, INVALIDATE_SESSIONS)

  const {code} = await failAfterSocketWait(callerSessionSocketClose, 'close of the caller’s socket')
  expect(code).toBe(4403)
  expect(callerSessionSocket.messages.filter(({type}) => type === 'error')).toEqual([])
  await renameTeam(teamId, encodeAuthToken(new AuthToken({sub: userId, tms: [teamId]})))
  await failAfterSocketWait(
    teammateSocket.waitFor(isTeamOnlySocketEvent),
    'team event on the teammate’s socket'
  )
  await expectEndedSocket(oldSessionSocket, oldSessionSocketClose, 'old session')
  await expectEndedSocket(renewedSessionSocket, renewedSessionSocketClose, 'renewed session')
  for (const bearerToken of [oldSessionToken, renewedSessionToken, callerSessionToken]) {
    expect(await getViewerErrorCode(bearerToken)).toBe('UNAUTHENTICATED')
  }
  teammateSocket.socket.close()
})

test('Signing out everywhere over HTTP ends the caller’s session too, and closes every socket of the user, even one that holds only a team subscription', async () => {
  const {userId, teamId} = await signUp()
  const teammateSocket = await openTeammateSocket(teamId)
  const oldSessionToken = startSession(userId, teamId, 60)
  const callerSessionToken = startSession(userId, teamId, 30)
  const oldTeamOnlySocket = await subscribeToNotifications(oldSessionToken, TEAM_SUBSCRIPTION)
  const callerTeamOnlySocket = await subscribeToNotifications(callerSessionToken, TEAM_SUBSCRIPTION)
  const callerSessionSocket = await openSessionSocket(callerSessionToken)
  const oldTeamOnlySocketClose = watchClose(oldTeamOnlySocket)
  const callerTeamOnlySocketClose = watchClose(callerTeamOnlySocket)
  const callerSessionSocketClose = watchClose(callerSessionSocket)

  const invalidateSessionsResult = await sendPublic({
    query: INVALIDATE_SESSIONS,
    bearerToken: callerSessionToken
  })
  expect(invalidateSessionsResult.errors).toBeUndefined()
  await renameTeam(teamId, encodeAuthToken(new AuthToken({sub: userId, tms: [teamId]})))
  await failAfterSocketWait(
    teammateSocket.waitFor(isTeamOnlySocketEvent),
    'team event on the teammate’s socket'
  )

  const oldTeamOnlyClose = await failAfterSocketWait(
    oldTeamOnlySocketClose,
    'close of the old team-only socket'
  )
  expect(oldTeamOnlyClose.code).toBe(4403)
  const callerTeamOnlyClose = await failAfterSocketWait(
    callerTeamOnlySocketClose,
    'close of the caller’s team-only socket'
  )
  expect(callerTeamOnlyClose.code).toBe(4403)
  for (const teamOnlySocket of [oldTeamOnlySocket, callerTeamOnlySocket]) {
    expect(teamOnlySocket.messages.filter(isTeamOnlySocketEvent)).toEqual([])
  }
  await expectEndedSocket(callerSessionSocket, callerSessionSocketClose, 'caller’s')
  expect(await getViewerErrorCode(callerSessionToken)).toBe('UNAUTHENTICATED')
  teammateSocket.socket.close()
})

test('Signing out everywhere ends a renewed session too, and a sign-in right after it works', async () => {
  const {userId, teamId, orgId, email, password} = await signUp()
  const oldSession = new AuthToken({sub: userId, tms: [teamId]})
  const oldSessionIssuedAt = oldSession.iat - 60
  const tokenWithoutStart = {...oldSession, auth_time: undefined, iat: oldSessionIssuedAt}
  const oldSessionToken = encodeAuthToken(tokenWithoutStart)
  const oldSessionSocket = await subscribeToNotifications(
    oldSessionToken,
    RENEWED_SESSION_NOTIFICATIONS
  )
  const oldSessionSocketClose = watchClose(oldSessionSocket)

  const addTeamResult = await sendPublic({
    query: ADD_TEAM,
    variables: {newTeam: {name: `Team ${generateUID()}`, orgId, isPublic: false}},
    bearerToken: oldSessionToken
  })
  expect(addTeamResult.errors).toBeUndefined()
  const renewedToken = getAuthTokenFromSetCookie(addTeamResult.cookie)
  expect(renewedToken?.iat).toBeGreaterThan(oldSessionIssuedAt)
  expect(renewedToken?.auth_time).toBe(oldSessionIssuedAt)
  const {payload} = await failAfterSocketWait(
    oldSessionSocket.waitFor(
      ({payload}) => !!payload?.data?.notificationSubscription?.AuthTokenPayload
    ),
    'renewed token on the old socket'
  )
  const socketToken = decode(payload.data.notificationSubscription.AuthTokenPayload.id, {
    json: true
  })
  expect(socketToken?.auth_time).toBe(oldSessionIssuedAt)
  const viewerBeforeCall = await sendPublic({query: VIEWER_ID, cookie: addTeamResult.cookie})
  expect(viewerBeforeCall.data.viewer.id).toBe(userId)

  const callerSessionToken = startSession(userId, teamId, 30)
  const invalidateSessionsResult = await sendPublic({
    query: INVALIDATE_SESSIONS,
    bearerToken: callerSessionToken
  })
  expect(invalidateSessionsResult.errors).toBeUndefined()

  const viewerAfterCall = await sendPublic({query: VIEWER_ID, cookie: addTeamResult.cookie})
  expect(viewerAfterCall.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED')
  const {code} = await failAfterSocketWait(oldSessionSocketClose, 'close of the old socket')
  expect(code).toBe(4403)
  const loginResult = await sendPublic({query: LOGIN_WITH_PASSWORD, variables: {email, password}})
  expect(loginResult.errors).toBeUndefined()
  const viewerAfterLogin = await sendPublic({query: VIEWER_ID, cookie: loginResult.cookie})
  expect(viewerAfterLogin.data.viewer.id).toBe(userId)
})

test('Signing out everywhere refuses a page socket of an ended session and opens one for a new session', async () => {
  const {userId, teamId, cookie} = await signUp()
  const pageId = await createPage(cookie, teamId)
  const renewedSessionToken = startSession(userId, teamId, 60, -5)
  expect(
    await failAfterSocketWait(openPageSocket(renewedSessionToken, pageId), 'page socket before')
  ).toBe('synced')

  const invalidateSessionsResult = await sendPublic({query: INVALIDATE_SESSIONS, cookie})
  expect(invalidateSessionsResult.errors).toBeUndefined()

  expect(
    await failAfterSocketWait(openPageSocket(renewedSessionToken, pageId), 'page socket after')
  ).toBe('Unauthenticated')
  const newSessionToken = encodeAuthToken(new AuthToken({sub: userId, tms: [teamId]}))
  expect(
    await failAfterSocketWait(
      openPageSocket(newSessionToken, pageId),
      'page socket of a new session'
    )
  ).toBe('synced')
})
