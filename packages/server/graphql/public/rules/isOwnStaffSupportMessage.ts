import {GraphQLError} from 'graphql'
import {rule} from 'graphql-shield'
import SupportMessageId from '../../../support/SupportMessageId'
import {getUserId} from '../../../utils/authorization'
import type {RuleContext} from '../../graphql'
import {getResolverDotPath, type ResolverDotPath} from './getResolverDotPath'

export const isOwnStaffSupportMessage = <T>(messageIdDotPath: ResolverDotPath<T>) =>
  rule('isOwnStaffSupportMessage', {cache: 'strict'})(
    async (source, args, {authToken, dataLoader}: RuleContext) => {
      const messageId = SupportMessageId.split(getResolverDotPath(messageIdDotPath, source, args))
      const message =
        messageId === null ? null : await dataLoader.get('supportMessages').load(messageId)
      if (!message) {
        return new GraphQLError('Support message not found', {extensions: {code: 'NOT_FOUND'}})
      }
      const viewerId = getUserId(authToken)
      const members = await dataLoader.get('supportThreadMembersByThreadId').load(message.threadId)
      const viewerMember = members.find(({userId}) => userId === viewerId)
      return message.createdBy === viewerId && viewerMember?.isStaff
        ? true
        : new GraphQLError('You can only edit your own messages', {
            extensions: {code: 'FORBIDDEN'}
          })
    }
  )
