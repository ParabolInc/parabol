import {Dialog} from '../../../../ui/Dialog/Dialog'
import {DialogContent} from '../../../../ui/Dialog/DialogContent'
import type {ChatChannels} from './chatChannelOptions'
import type {
  NotificationSettings,
  OrganizationNotificationDefault,
  TeamNotificationPreference
} from './notificationSettingsTypes'
import TeamNotificationForm from './TeamNotificationForm'

interface Props {
  isOpen: boolean
  onClose: () => void
  teamPreference: TeamNotificationPreference
  organizationDefault: OrganizationNotificationDefault
  settings: NotificationSettings
  chatChannels: ChatChannels
}

const TeamNotificationDialog = ({isOpen, onClose, ...formProps}: Props) => (
  <Dialog isOpen={isOpen} onClose={onClose}>
    <DialogContent className='md:w-[640px]'>
      <TeamNotificationForm onClose={onClose} {...formProps} />
    </DialogContent>
  </Dialog>
)

export default TeamNotificationDialog
