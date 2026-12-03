import {useNavigate} from '@tanstack/react-router'
import {useState} from 'react'
import useStartMeetingSeriesNowMutation from '../mutations/useStartMeetingSeriesNowMutation'
import useAtmosphere from './useAtmosphere'

interface Props {
  meetingSeriesId: string | undefined
  endedAt: string | null | undefined
}

const useStartSeriesNow = (props: Props) => {
  const {meetingSeriesId, endedAt} = props
  const [isStartSeriesNowOpen, setIsStartSeriesNowOpen] = useState(false)
  const atmosphere = useAtmosphere()
  const navigate = useNavigate()
  const [startSeriesNow, isStartingSeries] = useStartMeetingSeriesNowMutation()

  const startNextMeeting = () => {
    if (!meetingSeriesId || isStartingSeries) return
    setIsStartSeriesNowOpen(false)
    startSeriesNow({
      variables: {meetingSeriesId},
      onCompleted: (res) => {
        // an owner can schedule for teams they are not on, & cannot join those meetings
        const {meeting: nextMeeting} = res.startMeetingSeriesNow
        if (nextMeeting) {
          navigate({to: '/meet/$meetingId', params: {meetingId: nextMeeting.id}})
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
  // a meeting that already ended has nothing to confirm; a running one is ended by the next
  const onStartSeriesNow = () => (endedAt ? startNextMeeting() : setIsStartSeriesNowOpen(true))
  const closeStartSeriesNow = () => setIsStartSeriesNowOpen(false)

  return {
    isStartSeriesNowOpen,
    closeStartSeriesNow,
    startNextMeeting,
    onStartSeriesNow,
    isStartingSeries
  }
}

export default useStartSeriesNow
