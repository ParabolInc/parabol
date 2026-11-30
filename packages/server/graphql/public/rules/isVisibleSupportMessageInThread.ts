import {GraphQLError} from 'graphql'
import {rule} from 'graphql-shield'
import SupportMessageId from '../../../support/SupportMessageId'
import SupportThreadId from '../../../support/SupportThreadId'
import {isSuperUser} from '../../../utils/authorization'
import type {RuleContext} from '../../graphql'
import {getResolverDotPath, type ResolverDotPath} from './getResolverDotPath'

export const isVisibleSupportMessageInThread = <T>(
  messageIdDotPath: ResolverDotPath<T>,
  threadIdDotPath: ResolverDotPath<T>
) =>
  rule('isVisibleSupportMessageInThread', {cache: 'strict'})(
    async (source, args, {authToken, dataLoader}: RuleContext) => {
      const messageId = SupportMessageId.split(getResolverDotPath(messageIdDotPath, source, args))
      const threadId = SupportThreadId.split(getResolverDotPath(threadIdDotPath, source, args))
      const message =
        messageId === null || threadId === null
          ? null
          : await dataLoader.get('supportMessages').load(messageId)
      return message &&
        message.threadId === threadId &&
        (!message.isInternal || isSuperUser(authToken))
        ? true
        : new GraphQLError('Support message not found', {extensions: {code: 'NOT_FOUND'}})
    }
  )
