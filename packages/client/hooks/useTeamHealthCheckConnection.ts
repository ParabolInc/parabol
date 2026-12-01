import {useNavigate} from '@tanstack/react-router'
import {useEffect} from 'react'
import Atmosphere from '../Atmosphere'
import useJoinTeamHealthCheckMutation from '../mutations/useJoinTeamHealthCheckMutation'
import MeetingSubscription from '../subscriptions/MeetingSubscription'
import useAtmosphere from './useAtmosphere'

// The server lets only a check's members subscribe to it, so the viewer joins first. Teammates join
// and answer at the same time, so once the server is listening, joining again reads what the viewer
// missed since. The subscription's messages wait for it, so an older answer count can't replace a
// newer one. A reconnect does the same
const useTeamHealthCheckConnection = (
  teamHealthMeetingId: string | undefined,
  isMember: boolean,
  shouldJoin: boolean
) => {
  const atmosphere = useAtmosphere()
  const navigate = useNavigate()
  const [joinTeamHealthCheck] = useJoinTeamHealthCheckMutation()
  useEffect(() => {
    if (!teamHealthMeetingId || !shouldJoin) return
    joinTeamHealthCheck({variables: {meetingId: teamHealthMeetingId}})
  }, [teamHealthMeetingId, shouldJoin])
  useEffect(() => {
    if (!teamHealthMeetingId || !isMember) return
    const variables = {meetingId: teamHealthMeetingId}
    const subKey = Atmosphere.getKey(MeetingSubscription.key, variables)
    const joinAgain = () => {
      const releaseMessages = atmosphere.holdSubscription(subKey)
      joinTeamHealthCheck({variables, onCompleted: releaseMessages, onError: releaseMessages})
    }
    atmosphere.subscriptionAckHandlers.set(subKey, joinAgain)
    const releaseSubscription = atmosphere.retainSubscription(
      MeetingSubscription,
      variables,
      {navigate},
      5000
    )
    return () => {
      if (atmosphere.subscriptionAckHandlers.get(subKey) === joinAgain) {
        atmosphere.subscriptionAckHandlers.delete(subKey)
      }
      releaseSubscription()
    }
  }, [teamHealthMeetingId, isMember])
}

export default useTeamHealthCheckConnection
