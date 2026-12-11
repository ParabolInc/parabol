import {hostOf} from '../../../../integrations/platform/integrationServiceProviders'
import {Button} from '../../../../ui/Button/Button'
import getLoginService, {LOGIN_SERVICES} from './getLoginService'
import type {LoginProvider, ViewerTeam} from './integrationLoginTypes'
import useConnectIntegration from './useConnectIntegration'

interface Props {
  /** The providers of every service the viewer has no login for */
  providers: readonly LoginProvider[]
  viewerTeams: readonly ViewerTeam[]
}

const AddIntegrationList = ({providers, viewerTeams}: Props) => {
  const [connect, submitting] = useConnectIntegration(viewerTeams)
  const providersByPopularity = LOGIN_SERVICES.flatMap((service) =>
    providers.filter((provider) => provider.service === service)
  )
  if (providersByPopularity.length === 0) return null
  return (
    <>
      <h2 className='m-0 mt-7 mb-2.5 font-semibold text-[13px] text-fg-secondary leading-5'>
        Add an integration
      </h2>
      <div className='grid grid-cols-2 gap-3 sm:grid-cols-3'>
        {providersByPopularity.map((provider) => {
          const loginService = getLoginService(provider.service)
          if (!loginService) return null
          const host =
            provider.scope !== 'global' && provider.serverBaseUrl && hostOf(provider.serverBaseUrl)
          return (
            <Button
              key={provider.id}
              disabled={submitting}
              onClick={() => connect(provider)}
              className='min-w-0 shrink justify-start gap-2.5 whitespace-normal rounded-lg border border-hairline bg-surface-card px-3 py-2.5 text-left font-medium text-fg-primary text-sm hover:bg-surface-hover'
            >
              <span className='flex size-7 shrink-0 items-center justify-center'>
                {loginService.logo}
              </span>
              <span className='min-w-0'>
                <span className='block truncate'>{loginService.title}</span>
                {host && <span className='block truncate text-fg-secondary text-xs'>{host}</span>}
              </span>
            </Button>
          )
        })}
      </div>
    </>
  )
}

export default AddIntegrationList
