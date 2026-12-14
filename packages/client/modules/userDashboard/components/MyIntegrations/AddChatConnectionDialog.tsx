import type {NotifierClientIntegration} from '../../../../integrations/platform/registry'
import AddChatLoginDialog from './AddChatLoginDialog'
import type {LoginProvider, ViewerTeam} from './integrationLoginTypes'
import WebhookDialog from './WebhookDialog'

interface Props {
  isOpen: boolean
  onClose: () => void
  definition: NotifierClientIntegration
  /** What a chat tool signs in with. A webhook has none until it is added */
  provider: LoginProvider | undefined
  viewerTeams: readonly ViewerTeam[]
}

const AddChatConnectionDialog = ({isOpen, onClose, definition, provider, viewerTeams}: Props) => {
  if (definition.capabilities.notify.webhook) {
    return (
      <WebhookDialog
        isOpen={isOpen}
        onClose={onClose}
        definition={definition}
        connection={null}
        viewerTeams={viewerTeams}
      />
    )
  }
  if (!provider) return null
  return (
    <AddChatLoginDialog
      isOpen={isOpen}
      onClose={onClose}
      definition={definition}
      provider={provider}
      viewerTeams={viewerTeams}
    />
  )
}

export default AddChatConnectionDialog
