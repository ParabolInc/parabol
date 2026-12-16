import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import {Button} from '../../ui/Button/Button'
import GcalClientManager from '../../utils/GcalClientManager'

export interface CalendarGcal {
  teamId: string
  cloudProvider: {readonly id: string; readonly clientId: string}
  isConnected: boolean
}

interface Props {
  gcal: CalendarGcal | null
  isShown: boolean
  onShow: () => void
  onHide: () => void
}

const MeetingCalendarBusyNudge = ({gcal, isShown, onShow, onHide}: Props) => {
  const atmosphere = useAtmosphere()
  const mutationProps = useMutationProps()
  if (!gcal) return null
  if (gcal.isConnected && isShown) {
    return (
      <div className='mt-auto flex flex-col gap-2 border-hairline border-t pt-4'>
        <span className='flex items-center gap-2 text-fg-secondary text-sm'>
          <span className='size-3.5 shrink-0 rounded-sm border border-hairline-strong bg-surface-well' />
          Busy in Google Calendar
        </span>
        <Button variant='flat' size='sm' onClick={onHide} className='self-start px-0'>
          Hide busy times
        </Button>
      </div>
    )
  }
  const showGoogleCalendar = () => {
    if (!gcal.isConnected) {
      const {id: providerId, clientId} = gcal.cloudProvider
      GcalClientManager.openOAuth(atmosphere, providerId, clientId, gcal.teamId, mutationProps)
    }
    onShow()
  }
  return (
    <div className='mt-auto flex flex-col gap-2 border-hairline border-t pt-4'>
      <span className='text-fg-secondary text-sm'>
        Show when you’re busy, from your own calendar.
      </span>
      <div className='flex flex-wrap gap-1.5'>
        <Button variant='outline' size='sm' onClick={showGoogleCalendar}>
          Google Calendar
        </Button>
        <Button variant='outline' size='sm' disabled>
          Outlook · Coming soon
        </Button>
      </div>
    </div>
  )
}

export default MeetingCalendarBusyNudge
