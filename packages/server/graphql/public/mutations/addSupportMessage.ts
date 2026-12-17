import {GraphQLError} from 'graphql'
import getKysely from '../../../postgres/getKysely'
import getSupportAttachmentFolders from '../../../support/getSupportAttachmentFolders'
import insertSupportMessage from '../../../support/insertSupportMessage'
import isSupportStaffWriter from '../../../support/isSupportStaffWriter'
import parseSupportMessageContent from '../../../support/parseSupportMessageContent'
import publishSupportThreadEvent from '../../../support/publishSupportThreadEvent'
import SupportThreadId from '../../../support/SupportThreadId'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const addSupportMessage: MutationResolvers['addSupportMessage'] = async (
  _source,
  {threadId: threadCode, content, isInternal},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const operationId = dataLoader.share()
  const threadId = SupportThreadId.split(threadCode)
  if (threadId === null) {
    throw new GraphQLError('Support thread not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const isStaffAuthor = await isSupportStaffWriter(threadId, viewerId, authToken, dataLoader)
  const message = parseSupportMessageContent(
    content,
    getSupportAttachmentFolders(threadId, !!isInternal)
  )
  const pg = getKysely()
  const {messageId, isReplay} = await pg.transaction().execute((trx) =>
    insertSupportMessage(trx, {
      ...message,
      threadId,
      authorId: viewerId,
      isStaffAuthor,
      isInternal: !!isInternal
    })
  )
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  const data = {threadId, messageId}
  if (!isReplay) {
    await publishSupportThreadEvent('AddSupportMessagePayload', data, {
      isStaffOnly: !!isInternal,
      dataLoader,
      subOptions: {mutatorId, operationId}
    })
  }
  return data
}

export default addSupportMessage
