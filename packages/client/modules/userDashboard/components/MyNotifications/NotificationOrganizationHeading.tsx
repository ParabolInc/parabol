import {useState} from 'react'
import {Button} from '../../../../ui/Button/Button'
import type {ChatChannels} from './chatChannelOptions'
import NotificationChannelLabel from './NotificationChannelLabel'
import type {
  NotificationSettings,
  OrganizationNotificationDefault
} from './notificationSettingsTypes'
import OrganizationChannelDialog from './OrganizationChannelDialog'

interface Props {
  organizationDefault: OrganizationNotificationDefault
  showsOrganizationName: boolean
  connectTeamId: string
  settings: NotificationSettings
  chatChannels: ChatChannels
}

export const notificationRowActionClassName =
  'px-2 py-1 font-semibold text-[13px] text-accent-strong leading-5'

const NotificationOrganizationHeading = (props: Props) => {
  const {organizationDefault, showsOrganizationName, connectTeamId, settings, chatChannels} = props
  const {organization, channels} = organizationDefault
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const hasDefault = channels.length > 0
  return (
    <div className='flex flex-wrap items-center gap-x-4 gap-y-0.5 border-hairline border-t bg-surface-well/50 py-2 pr-3 pl-4 first:rounded-t-lg first:border-t-0'>
      <h3 className='wrap-anywhere m-0 min-w-0 flex-1 font-semibold text-fg-secondary text-xs uppercase leading-5 tracking-[0.04em] sm:w-40 sm:flex-none'>
        {showsOrganizationName ? organization.name : 'Default channel'}
      </h3>
      <div className='order-last flex w-full min-w-0 items-center gap-2 sm:order-none sm:w-auto sm:flex-1'>
        {showsOrganizationName && hasDefault && (
          <span className='text-[13px] text-fg-secondary'>Default</span>
        )}
        <NotificationChannelLabel
          channels={channels}
          chatChannels={chatChannels}
          showsConnection={settings.connections.length > 1}
          emptyLabel={showsOrganizationName ? 'No default channel' : 'No channel'}
        />
      </div>
      <Button
        variant='flat'
        className={notificationRowActionClassName}
        aria-label={`${hasDefault ? 'Change' : 'Choose'} the default channel for ${organization.name}`}
        onClick={() => setIsDialogOpen(true)}
      >
        {hasDefault ? 'Change' : 'Choose'}
      </Button>
      <span aria-hidden className='w-9 shrink-0' />
      <OrganizationChannelDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        organizationDefault={organizationDefault}
        connectTeamId={connectTeamId}
        connections={settings.connections}
        chatChannels={chatChannels}
      />
    </div>
  )
}

export default NotificationOrganizationHeading
