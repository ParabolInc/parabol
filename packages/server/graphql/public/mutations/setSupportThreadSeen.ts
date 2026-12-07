import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import markSupportThreadSeen from '../../../support/markSupportThreadSeen'
import SupportMessageId from '../../../support/SupportMessageId'
import SupportThreadId from '../../../support/SupportThreadId'
import {getUserId} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const setSupportThreadSeen: MutationResolvers['setSupportThreadSeen'] = async (
  _source,
  {threadId: threadCode, messageId: messageCode},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const operationId = dataLoader.share()
  const threadId = SupportThreadId.split(threadCode)!
  const messageId = SupportMessageId.split(messageCode)!
  const message = await dataLoader.get('supportMessages').loadNonNull(messageId)
  await markSupportThreadSeen(getKysely(), threadId, viewerId, message.createdAt)
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  const data = {threadId}
  publish(SubscriptionChannel.NOTIFICATION, viewerId, 'SetSupportThreadSeenPayload', data, {
    mutatorId,
    operationId
  })
  return data
}

export default setSupportThreadSeen
