import {GraphQLError} from 'graphql'
import {CloseCode, MessageType, stringifyMessage} from 'graphql-ws'
import type {Extra} from 'graphql-ws/use/uWebSockets'
import {activeClients} from './activeClients'
import checkBlacklistJWT from './utils/checkBlacklistJWT'

export const makeSessionInvalidatedError = () =>
  new GraphQLError('Session invalidated', {extensions: {code: 'SESSION_INVALIDATED'}})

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
