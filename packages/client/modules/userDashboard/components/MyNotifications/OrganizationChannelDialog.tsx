import {Dialog} from '../../../../ui/Dialog/Dialog'
import {DialogContent} from '../../../../ui/Dialog/DialogContent'
import type {ChatChannels} from './chatChannelOptions'
import type {ChatConnection, OrganizationNotificationDefault} from './notificationSettingsTypes'
import OrganizationChannelForm from './OrganizationChannelForm'

interface Props {
  isOpen: boolean
  onClose: () => void
  organizationDefault: OrganizationNotificationDefault
  connectTeamId: string
  connections: readonly ChatConnection[]
  chatChannels: ChatChannels
}

const OrganizationChannelDialog = ({isOpen, onClose, ...formProps}: Props) => (
  <Dialog isOpen={isOpen} onClose={onClose}>
    <DialogContent className='md:w-[480px]'>
      <OrganizationChannelForm onClose={onClose} {...formProps} />
    </DialogContent>
  </Dialog>
)

export default OrganizationChannelDialog
