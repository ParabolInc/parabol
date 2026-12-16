import type {NotifierClientIntegration} from '../../../../integrations/platform/registry'
import {Dialog} from '../../../../ui/Dialog/Dialog'
import {DialogContent} from '../../../../ui/Dialog/DialogContent'
import type {ChatConnection, ViewerTeam} from './integrationLoginTypes'
import WebhookForm from './WebhookForm'

interface Props {
  isOpen: boolean
  onClose: () => void
  definition: NotifierClientIntegration
  connection: ChatConnection | null
  viewerTeams: readonly ViewerTeam[]
}

const WebhookDialog = ({isOpen, onClose, ...formProps}: Props) => (
  <Dialog isOpen={isOpen} onClose={onClose}>
    <DialogContent className='md:w-[480px]'>
      <WebhookForm onClose={onClose} {...formProps} />
    </DialogContent>
  </Dialog>
)

export default WebhookDialog
