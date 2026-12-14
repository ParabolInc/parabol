import useAtmosphere from '../../../../hooks/useAtmosphere'
import useMutationProps from '../../../../hooks/useMutationProps'
import {
  type RawServiceProvider,
  toConnectProviderRef
} from '../../../../integrations/platform/integrationServiceProviders'
import getMutationError from '../../../../utils/relay/getMutationError'
import getLoginService from './getLoginService'

type ConnectableProvider = RawServiceProvider & {
  service: string
  teamId: string | null | undefined
  orgId: string | null | undefined
}

interface ConnectOptions {
  /** The team to connect from. Absent means the provider's own team or organization, or the viewer's settings for a global one */
  teamId?: string | null
  onConnected?: () => void
}

const useConnectIntegration = (viewerTeams: readonly {id: string; orgId: string}[]) => {
  const atmosphere = useAtmosphere()
  const mutationProps = useMutationProps()
  const {submitting, onError, onCompleted} = mutationProps
  const connect = (provider: ConnectableProvider, options: ConnectOptions = {}) => {
    if (submitting) return
    const {onConnected} = options
    const providerTeamId =
      provider.teamId ?? viewerTeams.find((team) => team.orgId === provider.orgId)?.id ?? null
    const settingsTeamId = provider.scope === 'global' ? null : providerTeamId
    const isSignInOpen = getLoginService(provider.service)?.connect(atmosphere, {
      teamId: options.teamId === undefined ? settingsTeamId : options.teamId,
      mutationProps: {
        ...mutationProps,
        onCompleted: (res, errors) => {
          onCompleted(res, errors)
          if (!getMutationError(res, errors)) onConnected?.()
        }
      },
      provider: toConnectProviderRef(provider)
    })
    if (!isSignInOpen) onError({message: 'This integration is not set up to sign in from here'})
  }
  return [connect, submitting] as const
}

export default useConnectIntegration
