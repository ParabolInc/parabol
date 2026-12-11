import useAtmosphere from '../../../../hooks/useAtmosphere'
import useMutationProps from '../../../../hooks/useMutationProps'
import {toConnectProviderRef} from '../../../../integrations/platform/integrationServiceProviders'
import getLoginService from './getLoginService'
import type {LoginProvider, ViewerTeam} from './integrationLoginTypes'

/** Starts a provider's sign-in from the viewer's own settings, so the login is not tied to the team they happen to be on */
const useConnectIntegration = (viewerTeams: readonly ViewerTeam[]) => {
  const atmosphere = useAtmosphere()
  const mutationProps = useMutationProps()
  const {submitting, onError} = mutationProps
  const connect = (provider: LoginProvider) => {
    if (submitting) return
    // a provider that an organization or team set up is signed in to from one of its teams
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
