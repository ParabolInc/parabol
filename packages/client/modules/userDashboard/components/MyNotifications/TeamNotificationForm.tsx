import {useState} from 'react'
import {Button} from '../../../../ui/Button/Button'
import {DialogActions} from '../../../../ui/Dialog/DialogActions'
import {DialogTitle} from '../../../../ui/Dialog/DialogTitle'
import {type ChatChannels, getChatChannelLabel} from './chatChannelOptions'
import {getDifferingEventSettings} from './getTeamNotificationSummary'
import NotificationChannelPicker from './NotificationChannelPicker'
import {getChannelChoiceVariables, getSavedChannelOptions} from './notificationChannelChoice'
import {getEventsWithWay, setEventsWithWay} from './notificationEventWays'
import type {
  NotificationSettings,
  OrganizationNotificationDefault,
  TeamNotificationPreference
} from './notificationSettingsTypes'
import {getNotificationWays} from './notificationWays'
import TeamNotificationWays from './TeamNotificationWays'
import useSaveTeamNotifications from './useSaveTeamNotifications'

interface Props {
  onClose: () => void
  teamPreference: TeamNotificationPreference
  organizationDefault: OrganizationNotificationDefault
  settings: NotificationSettings
  chatChannels: ChatChannels
}

const TeamNotificationForm = (props: Props) => {
  const {onClose, teamPreference, organizationDefault, settings, chatChannels} = props
  const {team, channels, hasNoChannel} = teamPreference
  const {connections} = settings
  const savedEventSettings = teamPreference.events ?? settings.events
  const savedOptions = getSavedChannelOptions(channels, chatChannels)
  const savedChoice = savedOptions[0]?.key ?? (hasNoChannel ? 'none' : 'default')
  const [choice, setChoice] = useState(savedChoice)
  const [hasOwnChoices, setHasOwnChoices] = useState(
    () => getDifferingEventSettings(teamPreference.events, settings.events).length > 0
  )
  const [ownEventSettings, setOwnEventSettings] = useState(savedEventSettings)
  const [save, isSaving] = useSaveTeamNotifications()
  const ways = getNotificationWays(connections, settings.events)
  const submit = () => {
    const listedOptions = Object.values(chatChannels.optionsByConnectionId).flat()
    const changedWays = hasOwnChoices
      ? ways.filter(
          (way) =>
            getEventsWithWay(ownEventSettings, way).sort().join() !==
            getEventsWithWay(savedEventSettings, way).sort().join()
        )
      : []
    save(
      {
        teamId: team.id,
        channelVariables:
          choice === savedChoice
            ? undefined
            : getChannelChoiceVariables(choice, [...savedOptions, ...listedOptions]),
        dropsOwnChoices: !hasOwnChoices && !!teamPreference.events,
        eventsByChangedWay: Object.fromEntries(
          changedWays.map((way) => [way, getEventsWithWay(ownEventSettings, way)])
        )
      },
      onClose
    )
  }
  const [defaultChannel] = organizationDefault.channels
  return (
    <>
      <DialogTitle className='wrap-anywhere mb-4 pr-8'>{team.name}</DialogTitle>
      <NotificationChannelPicker
        connections={connections}
        chatChannels={chatChannels}
        savedOptions={savedOptions}
        value={choice}
        onChange={setChoice}
        defaultLabel={
          defaultChannel ? getChatChannelLabel(defaultChannel, chatChannels) : 'No channel'
        }
        connectTeamId={team.id}
      />
      {savedOptions.length > 1 && (
        <p className='m-0 mt-2 text-[13px] text-fg-secondary'>
          This team posts to more than one place today:{' '}
          {savedOptions.map(({label}) => label).join(', ')}. Saving another choice replaces them.
        </p>
      )}
      <TeamNotificationWays
        hasOwnChoices={hasOwnChoices}
        onHasOwnChoicesChange={setHasOwnChoices}
        eventSettings={hasOwnChoices ? ownEventSettings : settings.events}
        ways={ways}
        onWayChange={(way, events) =>
          setOwnEventSettings(setEventsWithWay(ownEventSettings, way, events))
        }
      />
      <DialogActions className='mt-4'>
        <Button variant='outline' size='md' onClick={onClose}>
          Cancel
        </Button>
        <Button variant='primary' size='md' disabled={isSaving} onClick={submit}>
          Save
        </Button>
      </DialogActions>
    </>
  )
}

export default TeamNotificationForm
