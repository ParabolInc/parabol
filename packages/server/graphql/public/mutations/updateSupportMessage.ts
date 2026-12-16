import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import {isEqualWhenSerialized} from 'parabol-client/shared/isEqualWhenSerialized'
import getKysely from '../../../postgres/getKysely'
import getSupportAttachmentFolders from '../../../support/getSupportAttachmentFolders'
import getSupportThreadSubject from '../../../support/getSupportThreadSubject'
import {SUPPORT_PLAINTEXT_CONTENT_LIMIT} from '../../../support/insertSupportMessage'
import parseSupportMessageContent from '../../../support/parseSupportMessageContent'
import publishSupportThreadEvent from '../../../support/publishSupportThreadEvent'
import SupportMessageId from '../../../support/SupportMessageId'
import type {MutationResolvers} from '../resolverTypes'

const updateSupportMessage: MutationResolvers['updateSupportMessage'] = async (
  _source,
  {messageId: messageCode, content},
  {dataLoader, socketId: mutatorId}
) => {
  const messageId = SupportMessageId.split(messageCode)
  if (messageId === null) {
    throw new GraphQLError('Support message not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const message = await dataLoader.get('supportMessages').loadNonNull(messageId)
  const {threadId, isInternal} = message
  const parsedMessage = parseSupportMessageContent(
    content,
    getSupportAttachmentFolders(threadId, isInternal)
  )
  const payloadSource = {threadId, messageId}
  if (isEqualWhenSerialized(parsedMessage.content, message.content)) return payloadSource

  const plaintextContent = parsedMessage.plaintextContent.slice(0, SUPPORT_PLAINTEXT_CONTENT_LIMIT)
  const threadMessages = await dataLoader.get('supportMessagesByThreadId').load(threadId)
  const isFirstMessage = threadMessages[0]?.id === messageId
  await getKysely()
    .transaction()
    .execute(async (trx) => {
      await trx
        .updateTable('SupportMessage')
        .set({content: parsedMessage.content, plaintextContent, editedAt: sql<Date>`now()`})
        .where('id', '=', messageId)
        .execute()
      if (isFirstMessage) {
        await trx
          .updateTable('SupportThread')
          .set({subject: getSupportThreadSubject(plaintextContent)})
          .where('id', '=', threadId)
          .execute()
      }
    })
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  await publishSupportThreadEvent('UpdateSupportMessagePayload', payloadSource, {
    isStaffOnly: isInternal,
    dataLoader,
    subOptions: {mutatorId, operationId: dataLoader.share()}
  })
  return payloadSource
}

export default updateSupportMessage
