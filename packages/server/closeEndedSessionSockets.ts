import {GraphQLError} from 'graphql'
import {CloseCode, MessageType, stringifyMessage} from 'graphql-ws'
import type {Extra} from 'graphql-ws/use/uWebSockets'
import {activeClients} from './activeClients'
import checkBlacklistJWT from './utils/checkBlacklistJWT'

export const makeSessionInvalidatedError = () =>
  new GraphQLError('Session invalidated', {extensions: {code: 'SESSION_INVALIDATED'}})

// the client signs out on the error, so it goes out ahead of the close on the notification subscription that carries it
export const closeSessionSocket = (extra: Extra, notificationSubscriptionId?: string) => {
  if (!activeClients.has(extra.socketId)) return
  if (notificationSubscriptionId) {
    extra.socket.send(
      stringifyMessage({
        id: notificationSubscriptionId,
        type: MessageType.Error,
        payload: [makeSessionInvalidatedError().toJSON()]
      })
    )
  }
  extra.socket.end(CloseCode.Forbidden, 'Session invalidated')
}

// a socket's token is checked only when it connects, so the sockets of a session that ended close on every server
const closeEndedSessionSockets = async (userIds: string[]) => {
  const affectedUserIds = new Set(userIds)
  const userSockets = Array.from(activeClients.values()).filter(({authToken}) =>
    affectedUserIds.has(authToken.sub)
  )
  await Promise.all(
    userSockets.map(async (extra) => {
      if (await checkBlacklistJWT(extra.authToken, true)) closeSessionSocket(extra)
    })
  )
}

export default closeEndedSessionSockets
