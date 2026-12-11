import {type NotNull, sql} from 'kysely'
import refreshAtlassianAuth from '../../../integrations/jira/refreshAtlassianAuth'
import getKysely from '../../../postgres/getKysely'
import type {MutationResolvers} from '../resolverTypes'

// auth.atlassian.com throttles a burst of thousands of refreshes, answering with non-JSON pages and dropped connections
const MAX_CONCURRENT_REFRESHES = 3

const updateOAuthRefreshTokens: MutationResolvers['updateOAuthRefreshTokens'] = async (
  _source,
  {updatedBefore},
  {dataLoader}
) => {
  // RESOLUTION
  const staleAtlassianAuths = await getKysely()
    .selectFrom('Integration')
    .select([
      'id',
      'userId',
      'service',
      'providerId',
      'accessToken',
      'refreshToken',
      sql<string>`coalesce("scopes", '')`.as('scope')
    ])
    .where('service', '=', 'jira')
    .where('updatedAt', '<=', updatedBefore)
    .where('isActive', '=', true)
    .where('accessToken', 'is not', null)
    .where('refreshToken', 'is not', null)
    .$narrowType<{accessToken: NotNull; refreshToken: NotNull}>()
    .execute()
  let refreshedCount = 0
  const refreshUntilNoneRemain = async () => {
    for (let auth = staleAtlassianAuths.pop(); auth; auth = staleAtlassianAuths.pop()) {
      const provider = await dataLoader.get('integrationProviders').loadNonNull(auth.providerId)
      if (provider.service !== 'jira') continue
      const refreshedAuth = await refreshAtlassianAuth(auth, provider)
      if (refreshedAuth) refreshedCount++
    }
  }
  await Promise.all(Array.from({length: MAX_CONCURRENT_REFRESHES}, refreshUntilNoneRemain))
  return refreshedCount
}

export default updateOAuthRefreshTokens
