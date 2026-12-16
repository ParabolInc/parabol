import type {NotifierClientIntegration} from '../../../../integrations/platform/registry'
import type {LoginProvider, ViewerTeam} from './integrationLoginTypes'
import useConnectIntegration from './useConnectIntegration'

interface Params {
  definition: NotifierClientIntegration
  provider: LoginProvider | undefined
  viewerTeams: readonly ViewerTeam[]
  openDialog: () => void
}

/** Signs in at once when the channel picked there can only go to one team. A webhook, or a choice of teams, needs the dialog */
const useAddChatConnection = ({definition, provider, viewerTeams, openDialog}: Params) => {
  const [connect] = useConnectIntegration(viewerTeams)
  const [onlyTeam] = viewerTeams.length === 1 ? viewerTeams : []
  return () => {
    if (provider && onlyTeam && !definition.capabilities.notify.webhook) {
      connect(provider, {teamId: onlyTeam.id})
    } else {
      openDialog()
    }
  }
}

export default useAddChatConnection
