import useAtmosphere from '../../hooks/useAtmosphere'
import type {MenuMutationProps} from '../../hooks/useMutationProps'
import {Checkbox} from '../../ui/Checkbox/Checkbox'
import GcalClientManager from '../../utils/GcalClientManager'

interface Props {
  teamId: string
  teamName: string
  cloudProvider: {readonly id: string; readonly clientId: string}
  isConnected: boolean
  isChecked: boolean
  onChange: (isChecked: boolean) => void
  mutationProps: MenuMutationProps
}

// as in the schedule dialog, asking for an invite before connecting Google Calendar connects it
const PendingMeetingInvite = (props: Props) => {
  const {teamId, teamName, cloudProvider, isConnected, isChecked, onChange, mutationProps} = props
  const atmosphere = useAtmosphere()
  const toggle = (nextIsChecked: boolean) => {
    if (nextIsChecked && !isConnected) {
      const {clientId, id: providerId} = cloudProvider
      GcalClientManager.openOAuth(atmosphere, providerId, clientId, teamId, mutationProps)
    }
    onChange(nextIsChecked)
  }
  return (
    <label className='flex cursor-pointer items-center gap-2 text-sm'>
      <Checkbox checked={isChecked} onCheckedChange={(checked) => toggle(checked === true)} />
      Invite {teamName} in Google Calendar
    </label>
  )
}

export default PendingMeetingInvite
