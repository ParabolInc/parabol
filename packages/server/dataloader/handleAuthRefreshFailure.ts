import getKysely from '../postgres/getKysely'
import expireIntegration from '../postgres/queries/expireIntegration'
import type {TeamMemberIntegrationAuth} from '../postgres/types'
import {Logger} from '../utils/Logger'
import logError from '../utils/logError'
import {isDeadGrant} from '../utils/OAuth2TokenError'
import {ThirdPartyResponseError} from '../utils/ThirdPartyResponseError'

export type RefreshFailedAuth = Pick<
  TeamMemberIntegrationAuth,
  'id' | 'userId' | 'service' | 'accessToken'
> & {teamId?: string}

/**
 * A refresh that failed either lost a race to another request that already rotated the tokens
 * (those tokens are returned, still usable) or means the grant is dead, in which case the login expires
 * so the user is prompted to reconnect instead of silently failing.
 * A non-OAuth2 response (e.g. an HTML error page during an outage) says nothing about the grant, so it is kept.
 * A dead grant is the expected end of a connection, so it is not logged as an error
 */
const handleAuthRefreshFailure = async (error: Error, auth: RefreshFailedAuth) => {
  const {id, userId, teamId, service, accessToken} = auth
  const currentTokens = await getKysely()
    .selectFrom('Integration')
    .select(['accessToken', 'refreshToken', 'scopes', 'expiresAt'])
    .where('id', '=', id)
    .where('isActive', '=', true)
    .executeTakeFirst()
  if (currentTokens && currentTokens.accessToken !== accessToken) return currentTokens
  const logOptions = {userId, tags: {service, ...(teamId && {teamId})}}
  if (isDeadGrant(error)) {
    Logger.warn(error, logOptions)
  } else {
    logError(error, logOptions)
  }
  if (error instanceof ThirdPartyResponseError) return null
  await expireIntegration(id)
  return null
}

export default handleAuthRefreshFailure
