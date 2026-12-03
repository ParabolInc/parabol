import {GraphQLError} from 'graphql'
import {rule} from 'graphql-shield'
import getSupportThreadMember from '../../../support/getSupportThreadMember'
import SupportThreadId from '../../../support/SupportThreadId'
import {getUserId} from '../../../utils/authorization'
import type {RuleContext} from '../../graphql'
import {cacheByDotPath, getResolverDotPath, type ResolverDotPath} from './getResolverDotPath'

export const isSupportThreadMember = <T>(threadIdDotPath: ResolverDotPath<T>) =>
  rule('isSupportThreadMember', {cache: cacheByDotPath(threadIdDotPath)})(
    async (source, args, {authToken, dataLoader}: RuleContext) => {
      const threadIdValue = getResolverDotPath(threadIdDotPath, source, args)
      const threadId = threadIdDotPath.startsWith('source')
        ? threadIdValue
        : SupportThreadId.split(threadIdValue)
      const member =
        typeof threadId === 'number'
          ? await getSupportThreadMember(threadId, getUserId(authToken), authToken, dataLoader)
          : null
      return member
        ? true
        : new GraphQLError('Support thread not found', {extensions: {code: 'NOT_FOUND'}})
    }
  )
