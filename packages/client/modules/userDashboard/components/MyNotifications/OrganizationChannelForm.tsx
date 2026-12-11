import {useState} from 'react'
import useSetNotificationChannelMutation from '../../../../mutations/useSetNotificationChannelMutation'
import {Button} from '../../../../ui/Button/Button'
import {DialogActions} from '../../../../ui/Dialog/DialogActions'
import {DialogTitle} from '../../../../ui/Dialog/DialogTitle'
import type {ChatChannels} from './chatChannelOptions'
import NotificationChannelPicker from './NotificationChannelPicker'
import {getChannelChoiceVariables, getSavedChannelOptions} from './notificationChannelChoice'
import type {ChatConnection, OrganizationNotificationDefault} from './notificationSettingsTypes'

interface Props {
  onClose: () => void
  organizationDefault: OrganizationNotificationDefault
  connectTeamId: string
  connections: readonly ChatConnection[]
  chatChannels: ChatChannels
}

const OrganizationChannelForm = (props: Props) => {
  const {onClose, organizationDefault, connectTeamId, connections, chatChannels} = props
  const {organization, channels} = organizationDefault
  const savedOptions = getSavedChannelOptions(channels, chatChannels)
  const savedChoice = savedOptions[0]?.key ?? 'none'
  const [choice, setChoice] = useState(savedChoice)
  const [setNotificationChannel, submitting] = useSetNotificationChannelMutation()
  const save = () => {
    if (choice === savedChoice) return onClose()
    const listedOptions = Object.values(chatChannels.optionsByConnectionId).flat()
    const {channel} = getChannelChoiceVariables(choice, [...savedOptions, ...listedOptions])
    setNotificationChannel({variables: {orgId: organization.id, channel}}, {onSuccess: onClose})
  }
  return (
    <>
      <DialogTitle className='wrap-anywhere mb-1 pr-8'>{organization.name}</DialogTitle>
      <p className='m-0 mb-4 text-fg-secondary text-sm leading-5'>
        Teams without a channel of their own post to this default.
      </p>
      <NotificationChannelPicker
        connections={connections}
        chatChannels={chatChannels}
        savedOptions={savedOptions}
        value={choice}
        onChange={setChoice}
        connectTeamId={connectTeamId}
      />
      <DialogActions className='mt-4'>
        <Button variant='outline' size='md' onClick={onClose}>
          Cancel
        </Button>
        <Button variant='primary' size='md' disabled={submitting} onClick={save}>
          Save
        </Button>
      </DialogActions>
    </>
  )
}

export default OrganizationChannelForm
