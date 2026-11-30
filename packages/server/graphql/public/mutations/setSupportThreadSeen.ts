import getKysely from '../../../postgres/getKysely'
import markSupportThreadSeen from '../../../support/markSupportThreadSeen'
import SupportMessageId from '../../../support/SupportMessageId'
import SupportThreadId from '../../../support/SupportThreadId'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const setSupportThreadSeen: MutationResolvers['setSupportThreadSeen'] = async (
  _source,
  {threadId: threadCode, messageId: messageCode},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)
  const threadId = SupportThreadId.split(threadCode)!
  const messageId = SupportMessageId.split(messageCode)!
  const message = await dataLoader.get('supportMessages').loadNonNull(messageId)
  await markSupportThreadSeen(getKysely(), threadId, viewerId, message.createdAt)
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  return {threadId}
}

export default setSupportThreadSeen
