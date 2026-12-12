import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import {isEqualWhenSerialized} from 'parabol-client/shared/isEqualWhenSerialized'
import getKysely from '../../../postgres/getKysely'
import getSupportThreadSubject from '../../../support/getSupportThreadSubject'
import {SUPPORT_PLAINTEXT_CONTENT_LIMIT} from '../../../support/insertSupportMessage'
import parseSupportMessageContent from '../../../support/parseSupportMessageContent'
import SupportMessageId from '../../../support/SupportMessageId'
import type {MutationResolvers} from '../resolverTypes'

const updateSupportMessage: MutationResolvers['updateSupportMessage'] = async (
  _source,
  {messageId: messageCode, content},
  {dataLoader}
) => {
  const messageId = SupportMessageId.split(messageCode)
  if (messageId === null) {
    throw new GraphQLError('Support message not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const parsed = parseSupportMessageContent(content)
  const message = await dataLoader.get('supportMessages').loadNonNull(messageId)
  const {threadId} = message
  const data = {threadId, messageId}
  if (isEqualWhenSerialized(parsed.content, message.content)) return data

  const plaintextContent = parsed.plaintextContent.slice(0, SUPPORT_PLAINTEXT_CONTENT_LIMIT)
  const threadMessages = await dataLoader.get('supportMessagesByThreadId').load(threadId)
  const isFirstMessage = threadMessages[0]?.id === messageId
  await getKysely()
    .transaction()
    .execute(async (trx) => {
      await trx
        .updateTable('SupportMessage')
        .set({content: parsed.content, plaintextContent, editedAt: sql<Date>`now()`})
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
  return data
}

export default updateSupportMessage
