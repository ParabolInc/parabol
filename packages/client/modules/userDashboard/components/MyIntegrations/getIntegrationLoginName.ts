import {hostOf} from '../../../../integrations/platform/integrationServiceProviders'
import type {IntegrationLogin} from './integrationLoginTypes'

/** What to call a login: the account, else its server when the provider is self-hosted. Null when the service has told us neither */
const getIntegrationLoginName = (login: Pick<IntegrationLogin, 'accountName' | 'provider'>) => {
  const {accountName, provider} = login
  if (accountName) return accountName
  const {scope, serverBaseUrl} = provider
  return (scope !== 'global' && serverBaseUrl && hostOf(serverBaseUrl)) || null
}

export default getIntegrationLoginName
