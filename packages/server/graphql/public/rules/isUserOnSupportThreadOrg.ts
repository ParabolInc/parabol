import {GraphQLError} from 'graphql'
import {rule} from 'graphql-shield'
import SupportThreadId from '../../../support/SupportThreadId'
import type {RuleContext} from '../../graphql'
import {getResolverDotPath, type ResolverDotPath} from './getResolverDotPath'

export const isUserOnSupportThreadOrg = <T>(
  userIdDotPath: ResolverDotPath<T>,
  threadIdDotPath: ResolverDotPath<T>
) =>
  rule('isUserOnSupportThreadOrg', {cache: 'strict'})(
    async (source, args, {dataLoader}: RuleContext) => {
      const threadId = SupportThreadId.split(getResolverDotPath(threadIdDotPath, source, args))
      const thread =
        threadId === null ? null : await dataLoader.get('supportThreads').load(threadId)
      if (!thread) {
        return new GraphQLError('Support thread not found', {extensions: {code: 'NOT_FOUND'}})
      }
      const userId: string = getResolverDotPath(userIdDotPath, source, args)
      const organizationUser = await dataLoader
        .get('organizationUsersByUserIdOrgId')
        .load({orgId: thread.orgId, userId})
      return organizationUser
        ? true
        : new GraphQLError('Only people in the thread’s organization can be added', {
            extensions: {code: 'FORBIDDEN'}
          })
    }
  )
