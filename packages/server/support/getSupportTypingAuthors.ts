import {isNotNull} from 'parabol-client/utils/predicates'
import type AuthToken from '../database/types/AuthToken'
import type {DataLoaderWorker} from '../graphql/graphql'
import {getUserId, isSuperUser} from '../utils/authorization'
import getRedis from '../utils/getRedis'
import getSupportAuthor, {type SupportAuthorSource} from './getSupportAuthor'
import {
  getSupportTypingKey,
  getSupportTypingUserId,
  type SupportTypingKind
} from './setSupportTypingState'

export default async function getSupportTypingAuthors(
  threadId: number,
  authToken: AuthToken,
  dataLoader: DataLoaderWorker
): Promise<SupportAuthorSource[]> {
  const viewerId = getUserId(authToken)
  const visibleKinds: SupportTypingKind[] = isSuperUser(authToken) ? ['reply', 'note'] : ['reply']
  const now = Date.now()
  const transaction = getRedis().multi()
  visibleKinds.forEach((kind) => {
    const key = getSupportTypingKey(threadId, kind)
    transaction.zremrangebyscore(key, '-inf', now).zrange(key, 0, -1)
  })
  const typingReadResults = (await transaction.exec()) ?? []
  const typingMembers = typingReadResults.flatMap(([, rangeResult], index) =>
    index % 2 === 1 && Array.isArray(rangeResult) ? rangeResult.map(String) : []
  )
  const typistIds = new Set(typingMembers.map(getSupportTypingUserId))
  typistIds.delete(viewerId)
  const authors = await Promise.all(
    [...typistIds].map((userId) => getSupportAuthor(threadId, userId, dataLoader, authToken))
  )
  return authors.filter(isNotNull)
}
