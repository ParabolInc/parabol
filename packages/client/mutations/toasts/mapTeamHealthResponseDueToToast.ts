import graphql from 'babel-plugin-relay/macro'
import type {mapTeamHealthResponseDueToToast_notification$data} from '../../__generated__/mapTeamHealthResponseDueToToast_notification.graphql'
import type {Snack} from '../../components/Snackbar'
import getTeamHealthClosesAt from '../../components/TeamHealth/getTeamHealthClosesAt'
import type {OnNextNavigateContext} from '../../types/relayMutations'
import makeNotificationToastKey from './makeNotificationToastKey'
import type {UnmaskedNotification} from './mapNotificationToToast'

graphql`
  fragment mapTeamHealthResponseDueToToast_notification on NotifyTeamHealthResponseDue {
    id
    meeting {
      id
      name
      scheduledEndTime
    }
  }
`

const mapTeamHealthResponseDueToToast = (
  notification: UnmaskedNotification<mapTeamHealthResponseDueToToast_notification$data>,
  {navigate}: OnNextNavigateContext
): Snack | null => {
  const {id: notificationId, meeting} = notification
  const {id: meetingId, name: meetingName, scheduledEndTime} = meeting
  const closesAt = getTeamHealthClosesAt(scheduledEndTime)

  return {
    key: makeNotificationToastKey(notificationId),
    autoDismiss: 10,
    message: `${meetingName} closes ${closesAt}. Share your responses before the results are revealed.`,
    action: {
      label: 'Share your responses',
      callback: () => {
        navigate({href: `/meet/${meetingId}/respond`})
      }
    }
  }
}

export default mapTeamHealthResponseDueToToast
