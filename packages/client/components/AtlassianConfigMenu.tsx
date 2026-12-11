import {useNavigate} from '@tanstack/react-router'
import useAtmosphere from '../hooks/useAtmosphere'
import type {MenuMutationProps} from '../hooks/useMutationProps'
import AtlassianClientManager from '../integrations/jira/AtlassianClientManager'
import type {ConnectProvider} from '../integrations/platform/ClientIntegrationDefinition'
import {MenuContent} from '../ui/Menu/MenuContent'
import {MenuItem} from '../ui/Menu/MenuItem'

interface Props {
  mutationProps: MenuMutationProps
  teamId: string
  provider: ConnectProvider
  heldScopes?: readonly string[] | null
}

const AtlassianConfigMenu = (props: Props) => {
  const {mutationProps, teamId, provider, heldScopes} = props
  const atmosphere = useAtmosphere()
  const navigate = useNavigate()
  const refreshToken = () => {
    AtlassianClientManager.openOAuth(
      atmosphere,
      teamId,
      provider,
      mutationProps,
      ['offline_access'],
      heldScopes
    )
  }

  return (
    <MenuContent>
      <MenuItem onClick={refreshToken}>Refresh token</MenuItem>
      <MenuItem onClick={() => navigate({to: '/me/integrations'})}>Manage in My Settings</MenuItem>
    </MenuContent>
  )
}

export default AtlassianConfigMenu
