import {useState} from 'react'
import useUpdateTeamNotificationPreferenceMutation from '../../../../mutations/useUpdateTeamNotificationPreferenceMutation'
import {Button} from '../../../../ui/Button/Button'
import {Switch} from '../../../../ui/Switch/Switch'
import type {ChatChannels} from './chatChannelOptions'
import getTeamChannels from './getTeamChannels'
import getTeamNotificationSummary from './getTeamNotificationSummary'
import NotificationChannelLabel from './NotificationChannelLabel'
import {notificationRowActionClassName} from './NotificationOrganizationHeading'
import type {
  NotificationSettings,
  OrganizationNotificationDefault,
  TeamNotificationPreference
} from './notificationSettingsTypes'
import TeamNotificationDialog from './TeamNotificationDialog'

interface Props {
  teamPreference: TeamNotificationPreference
  organizationDefault: OrganizationNotificationDefault
  settings: NotificationSettings
  chatChannels: ChatChannels
}

const NotificationTeamRow = (props: Props) => {
  const {teamPreference, organizationDefault, settings, chatChannels} = props
  const {team, isMuted} = teamPreference
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [updateTeamPreference, submitting] = useUpdateTeamNotificationPreferenceMutation()
  const {channels, isInherited} = getTeamChannels(teamPreference, organizationDefault)
  const action = channels.length > 0 ? 'Change' : 'Choose'
  return (
    <div className='border-hairline border-t py-2.5 pr-3 pl-4 first:border-t-0'>
      <div className='flex min-h-6 flex-wrap items-center gap-x-4 gap-y-0.5'>
        <span className='wrap-anywhere min-w-0 flex-1 text-base leading-6 sm:w-40 sm:flex-none sm:text-sm'>
          {team.name}
        </span>
        <div className='order-last w-full min-w-0 sm:order-none sm:w-auto sm:flex-1'>
          <NotificationChannelLabel
            channels={channels}
            chatChannels={chatChannels}
            suffix={isInherited ? 'default' : undefined}
            showsConnection={settings.connections.length > 1}
            emptyLabel='No channel'
          />
        </div>
        <Button
          variant='flat'
          className={notificationRowActionClassName}
          aria-label={`${action} what ${team.name} sends and where`}
          onClick={() => setIsDialogOpen(true)}
        >
          {action}
        </Button>
        <Switch
          isChecked={!isMuted}
          disabled={submitting}
          aria-label={`Notifications from ${team.name}`}
          onChange={(isOn) => updateTeamPreference({variables: {teamId: team.id, isMuted: !isOn}})}
        />
      </div>
      <div className='pt-0.5 text-[13px] text-fg-secondary leading-5'>
        {getTeamNotificationSummary(teamPreference, settings.events)}
      </div>
      <TeamNotificationDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        teamPreference={teamPreference}
        organizationDefault={organizationDefault}
        settings={settings}
        chatChannels={chatChannels}
      />
    </div>
  )
}

export default NotificationTeamRow
