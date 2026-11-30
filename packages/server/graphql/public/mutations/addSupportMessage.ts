import getKysely from '../../../postgres/getKysely'
import getSupportThreadMember from '../../../support/getSupportThreadMember'
import insertSupportMessage from '../../../support/insertSupportMessage'
import parseSupportMessageContent from '../../../support/parseSupportMessageContent'
import SupportThreadId from '../../../support/SupportThreadId'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const addSupportMessage: MutationResolvers['addSupportMessage'] = async (
  _source,
  {threadId: threadCode, content},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)
  const threadId = SupportThreadId.split(threadCode)!
  const member = await getSupportThreadMember(threadId, viewerId, dataLoader)
  const message = parseSupportMessageContent(content)
  const pg = getKysely()
  const {messageId} = await pg.transaction().execute((trx) =>
    insertSupportMessage(trx, {
      ...message,
      threadId,
      authorId: viewerId,
      isStaffAuthor: !!member?.isStaff,
      isInternal: false
    })
  )
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  return {threadId, messageId}
}

export default addSupportMessage
