import {useNavigate} from '@tanstack/react-router'
import {forwardRef} from 'react'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import type {MenuMutationProps} from '../../../../hooks/useMutationProps'
import type {ClientIntegrationDefinition} from '../../../../integrations/platform/ClientIntegrationDefinition'
import type {ServiceProvider} from '../../../../integrations/platform/integrationServiceProviders'
import {MenuContent} from '../../../../ui/Menu/MenuContent'
import {MenuItem} from '../../../../ui/Menu/MenuItem'

interface Props {
  definition: ClientIntegrationDefinition
  teamId: string
  provider: ServiceProvider
  grantedScopes: readonly string[]
  mutationProps: MenuMutationProps
}

const IntegrationServiceConfigMenu = forwardRef<HTMLDivElement, Props>((props, ref) => {
  const {definition, teamId, provider, grantedScopes, mutationProps} = props
  const atmosphere = useAtmosphere()
  const navigate = useNavigate()

  const refreshToken = () => {
    definition.connect(atmosphere, {teamId, mutationProps, provider, heldScopes: grantedScopes})
  }

  return (
    <MenuContent ref={ref}>
      <MenuItem onClick={refreshToken}>Refresh token</MenuItem>
      <MenuItem onClick={() => navigate({to: '/me/integrations'})}>Manage in My Settings</MenuItem>
    </MenuContent>
  )
})

export default IntegrationServiceConfigMenu
