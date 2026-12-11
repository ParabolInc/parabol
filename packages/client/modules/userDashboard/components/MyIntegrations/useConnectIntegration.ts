import useAtmosphere from '../../../../hooks/useAtmosphere'
import useMutationProps from '../../../../hooks/useMutationProps'
import {toConnectProviderRef} from '../../../../integrations/platform/integrationServiceProviders'
import getLoginService from './getLoginService'
import type {LoginProvider, ViewerTeam} from './integrationLoginTypes'

const useConnectIntegration = (viewerTeams: readonly ViewerTeam[]) => {
  const atmosphere = useAtmosphere()
  const mutationProps = useMutationProps()
  const {submitting, onError} = mutationProps
  const connect = (provider: LoginProvider) => {
    if (submitting) return
    const providerTeamId =
      provider.teamId ?? viewerTeams.find((team) => team.orgId === provider.orgId)?.id ?? null
    const isSignInOpen = getLoginService(provider.service)?.connect(atmosphere, {
      teamId: provider.scope === 'global' ? null : providerTeamId,
      mutationProps,
      provider: toConnectProviderRef(provider)
    })
    if (!isSignInOpen) onError({message: 'This integration is not set up to sign in from here'})
  }
  return [connect, submitting] as const
}

export default useConnectIntegration
