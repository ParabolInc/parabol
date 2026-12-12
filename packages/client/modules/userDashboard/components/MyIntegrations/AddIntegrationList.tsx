import {hostOf} from '../../../../integrations/platform/integrationServiceProviders'
import AddChatToolTile from './AddChatToolTile'
import AddIntegrationTile from './AddIntegrationTile'
import {CHAT_TOOLS, isChatToolAvailable} from './chatTools'
import getLoginService, {LOGIN_SERVICES} from './getLoginService'
import type {ChatConnection, LoginProvider, ViewerTeam} from './integrationLoginTypes'
import useConnectIntegration from './useConnectIntegration'

interface Props {
  providers: readonly LoginProvider[]
  connections: readonly ChatConnection[]
  viewerTeams: readonly ViewerTeam[]
}

const AddIntegrationList = ({providers, connections, viewerTeams}: Props) => {
  const [connect, submitting] = useConnectIntegration(viewerTeams)
  const providersByPopularity = LOGIN_SERVICES.flatMap((service) =>
    providers.filter((provider) => provider.service === service)
  )
  const unconnectedChatTools = CHAT_TOOLS.filter(
    ({service}) =>
      isChatToolAvailable(service) &&
      !connections.some((connection) => connection.service === service)
  )
  if (providersByPopularity.length === 0 && unconnectedChatTools.length === 0) return null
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
            <AddIntegrationTile
              key={provider.id}
              logo={loginService.logo}
              title={loginService.title}
              host={host}
              disabled={submitting}
              onClick={() => connect(provider)}
            />
          )
        })}
        {unconnectedChatTools.map((tool) => (
          <AddChatToolTile key={tool.service} tool={tool} viewerTeams={viewerTeams} />
        ))}
      </div>
    </>
  )
}

export default AddIntegrationList
