import graphql from 'babel-plugin-relay/macro'
import type {mapResponseMentionedToToast_notification$data} from '../../__generated__/mapResponseMentionedToToast_notification.graphql'
import type {Snack} from '../../components/Snackbar'
import type {OnNextNavigateContext} from '../../types/relayMutations'
import getStandupResponseHref from '../../utils/meetings/getStandupResponseHref'
import makeNotificationToastKey from './makeNotificationToastKey'
import type {UnmaskedNotification} from './mapNotificationToToast'

graphql`
  fragment mapResponseMentionedToToast_notification on NotifyResponseMentioned {
    id
    response {
      id
      user {
        preferredName
      }
    }
    meeting {
      id
      name
    }
  }
`

const mapResponseMentionedToToast = (
  notification: UnmaskedNotification<mapResponseMentionedToToast_notification$data>,
  {navigate}: OnNextNavigateContext
): Snack | null => {
  const {id: notificationId, meeting, response} = notification
  const {preferredName: authorName} = response.user
  const {id: meetingId, name: meetingName} = meeting

  const message = `${authorName} mentioned you in their response in ${meetingName}.`

  // :TODO: (jmtaber129): Check if we're already open to the relevant standup response discussion
  // thread, and do nothing if we are.

  return {
    key: makeNotificationToastKey(notificationId),
    autoDismiss: 10,
    message,
    action: {
      label: 'See their response',
      callback: () => {
        navigate({href: getStandupResponseHref(meetingId, response.id)})
      }
    }
  }
}

export default mapResponseMentionedToToast
