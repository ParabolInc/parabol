import {useNavigate} from '@tanstack/react-router'
import useAtmosphere from '../../hooks/useAtmosphere'
import useStartMeetingSeriesNowMutation from '../../mutations/useStartMeetingSeriesNowMutation'

// starts a series' next meeting early, as the scheduled series card does, and goes to it
const useStartSeriesNow = () => {
  const atmosphere = useAtmosphere()
  const navigate = useNavigate()
  const [startNow, isStarting] = useStartMeetingSeriesNowMutation()
  const startSeriesNow = (meetingSeriesId: string, onStarted?: () => void) => {
    if (isStarting) return
    startNow({
      variables: {meetingSeriesId},
      onCompleted: (res) => {
        onStarted?.()
        // an owner can schedule for teams they are not on, & they cannot join those meetings
        const {meeting} = res.startMeetingSeriesNow
        if (meeting) {
          navigate({to: '/meet/$meetingId', params: {meetingId: meeting.id}})
          return
        }
        atmosphere.eventEmitter.emit('addSnackbar', {
          key: 'startMeetingSeriesNow',
          autoDismiss: 5,
          showDismissButton: true,
          message: 'Started the next meeting for each team'
        })
      }
    })
  }
  return [startSeriesNow, isStarting] as const
}

export default useStartSeriesNow
