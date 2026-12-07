import {GraphQLError} from 'graphql'
import publishSupportTypingChange from '../../../support/publishSupportTypingChange'
import SupportThreadId from '../../../support/SupportThreadId'
import setSupportTypingState from '../../../support/setSupportTypingState'
import {getUserId} from '../../../utils/authorization'
import type {MutationResolvers} from '../resolverTypes'

const setSupportTyping: MutationResolvers['setSupportTyping'] = async (
  _source,
  {threadId: threadCode, isTyping, isInternal},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const threadId = SupportThreadId.split(threadCode)
  const thread = threadId === null ? null : await dataLoader.get('supportThreads').load(threadId)
  if (!thread) {
    throw new GraphQLError('Support thread not found', {extensions: {code: 'NOT_FOUND'}})
  }
  const typingKind = isTyping ? (isInternal ? 'note' : 'reply') : null
  const typingChange = await setSupportTypingState(
    thread.id,
    viewerId,
    mutatorId ?? null,
    typingKind
  )
  await publishSupportTypingChange(thread.id, typingChange, dataLoader, {
    mutatorId,
    operationId: dataLoader.share()
  })
  return {threadId: thread.id}
}

export default setSupportTyping
