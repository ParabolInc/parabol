import {hostOf} from '../../../../integrations/platform/integrationServiceProviders'
import type {IntegrationLogin} from './integrationLoginTypes'

const getIntegrationLoginName = (login: Pick<IntegrationLogin, 'accountName' | 'provider'>) => {
  const {accountName, provider} = login
  if (accountName) return accountName
  const {scope, serverBaseUrl} = provider
  return (scope !== 'global' && serverBaseUrl && hostOf(serverBaseUrl)) || null
}

export default getIntegrationLoginName
