import AddSlackWorkspaceDialog from './AddSlackWorkspaceDialog'
import {type ChatTool, isWebhookTool} from './chatTools'
import type {ViewerTeam} from './integrationLoginTypes'
import WebhookDialog from './WebhookDialog'

interface Props {
  isOpen: boolean
  onClose: () => void
  tool: ChatTool
  viewerTeams: readonly ViewerTeam[]
}

const AddChatConnectionDialog = ({isOpen, onClose, tool, viewerTeams}: Props) =>
  isWebhookTool(tool) ? (
    <WebhookDialog
      isOpen={isOpen}
      onClose={onClose}
      tool={tool}
      connection={null}
      viewerTeams={viewerTeams}
    />
  ) : (
    <AddSlackWorkspaceDialog isOpen={isOpen} onClose={onClose} viewerTeams={viewerTeams} />
  )

export default AddChatConnectionDialog
