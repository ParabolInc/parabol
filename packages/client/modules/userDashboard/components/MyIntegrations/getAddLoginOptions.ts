import {hostOf} from '../../../../integrations/platform/integrationServiceProviders'
import type {IntegrationOption} from './IntegrationOptionsMenu'
import type {LoginProvider} from './integrationLoginTypes'

/** One menu item per provider the viewer can sign in to; a self-hosted one is named by its server */
const getAddLoginOptions = (
  providers: readonly LoginProvider[],
  connect: (provider: LoginProvider) => void
): IntegrationOption[] =>
  providers.map((provider) => {
    const host =
      provider.scope !== 'global' && provider.serverBaseUrl && hostOf(provider.serverBaseUrl)
    return {
      label: host ? `Add a login to ${host}` : 'Add another login',
      onSelect: () => connect(provider)
    }
  })

export default getAddLoginOptions
