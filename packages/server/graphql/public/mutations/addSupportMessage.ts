import {GraphQLError} from 'graphql'
import getKysely from '../../../postgres/getKysely'
import insertSupportMessage from '../../../support/insertSupportMessage'
import isSupportStaffWriter from '../../../support/isSupportStaffWriter'
import parseSupportMessageContent from '../../../support/parseSupportMessageContent'
import SupportThreadId from '../../../support/SupportThreadId'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const addSupportMessage: MutationResolvers['addSupportMessage'] = async (
  _source,
  {threadId: threadCode, content, isInternal},
  {authToken, dataLoader}
) => {
  const viewerId = getUserId(authToken)
  const threadId = SupportThreadId.split(threadCode)
  if (threadId === null) {
    throw new GraphQLError('Support thread not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const isStaffAuthor = await isSupportStaffWriter(threadId, viewerId, authToken, dataLoader)
  const message = parseSupportMessageContent(content)
  const pg = getKysely()
  const {messageId} = await pg.transaction().execute((trx) =>
    insertSupportMessage(trx, {
      ...message,
      threadId,
      authorId: viewerId,
      isStaffAuthor,
      isInternal: !!isInternal
    })
  )
  dataLoader.clearAll(['supportThreads', 'supportMessages'])
  return {threadId, messageId}
}

export default addSupportMessage
