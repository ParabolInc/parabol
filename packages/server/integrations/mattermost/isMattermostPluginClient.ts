import type AuthToken from '../../database/types/AuthToken'
import {selectOAuthAPIProvider} from '../../postgres/select'
import toMattermostServerUrl from './toMattermostServerUrl'

const isUnderPluginUrl = (redirectUri: string, pluginUrl: string) => {
  try {
    return toMattermostServerUrl(redirectUri).startsWith(pluginUrl)
  } catch {
    return false
  }
}

// Only the plugin on that server receives the codes for a client whose every redirect URI is under it
const isMattermostPluginClient = async (authToken: AuthToken, serverBaseUrl: string) => {
  const {aud, client_id: clientId} = authToken
  if (aud !== 'action-oauth2' || !clientId || !URL.canParse(serverBaseUrl)) return false
  const client = await selectOAuthAPIProvider().where('clientId', '=', clientId).executeTakeFirst()
  if (!client || client.redirectUris.length === 0) return false
  const pluginUrl = `${toMattermostServerUrl(serverBaseUrl)}/plugins/co.parabol.action/`
  return client.redirectUris.every((redirectUri) => isUnderPluginUrl(redirectUri, pluginUrl))
}

export default isMattermostPluginClient
