import handleAuthRefreshFailure, {
  type RefreshFailedAuth
} from '../../dataloader/handleAuthRefreshFailure'
import updateIntegrationTokens from '../../postgres/queries/updateIntegrationTokens'
import type {AtlassianAuth} from '../../postgres/types'
import type {IntegrationProviderJiraOAuth2} from '../../postgres/types/IntegrationProvider'
import JiraOAuth2Manager from './JiraOAuth2Manager'

const refreshAtlassianAuth = async <
  TAuth extends RefreshFailedAuth & Pick<AtlassianAuth, 'accessToken' | 'refreshToken' | 'scope'>
>(
  auth: TAuth,
  provider: IntegrationProviderJiraOAuth2
): Promise<TAuth | null> => {
  const {clientId, clientSecret, serverBaseUrl} = provider
  const manager = new JiraOAuth2Manager(clientId, clientSecret, serverBaseUrl)
  const oauthRes = await manager.refresh(auth.refreshToken)
  if (oauthRes instanceof Error) {
    const currentTokens = await handleAuthRefreshFailure(oauthRes, auth)
    if (!currentTokens?.accessToken || !currentTokens.refreshToken) return null
    const {accessToken, refreshToken, scopes, expiresAt} = currentTokens
    return {...auth, accessToken, refreshToken, scopes, expiresAt, scope: scopes ?? ''}
  }
  const {accessToken, refreshToken, scopes, expiresIn} = oauthRes
  const expiresAt = expiresIn ? new Date(Date.now() + (expiresIn - 30) * 1000) : null
  const tokens = {
    accessToken,
    refreshToken: refreshToken ?? auth.refreshToken,
    scopes: scopes ?? auth.scope,
    expiresAt
  }
  await updateIntegrationTokens(auth.id, tokens)
  return {...auth, ...tokens, scope: tokens.scopes}
}

export default refreshAtlassianAuth
