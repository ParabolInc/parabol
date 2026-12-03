import graphql from 'babel-plugin-relay/macro'
import type {mapResponseRepliedToToast_notification$data} from '../../__generated__/mapResponseRepliedToToast_notification.graphql'
import type {Snack} from '../../components/Snackbar'
import type {OnNextNavigateContext} from '../../types/relayMutations'
import getStandupResponseHref from '../../utils/meetings/getStandupResponseHref'
import makeNotificationToastKey from './makeNotificationToastKey'
import type {UnmaskedNotification} from './mapNotificationToToast'

graphql`
  fragment mapResponseRepliedToToast_notification on NotifyResponseReplied {
    id
    author {
      id
      preferredName
    }
    response {
      id
    }
    meeting {
      id
      name
    }
  }
`

const mapResponseRepliedToToast = (
  notification: UnmaskedNotification<mapResponseRepliedToToast_notification$data>,
  {navigate}: OnNextNavigateContext
): Snack | null => {
  const {id: notificationId, meeting, author, response} = notification
  const authorName = author ? author.preferredName : 'Anonymous'
  const {id: meetingId, name: meetingName} = meeting

  // :TODO: (jmtaber129): Check if we're already open to the relevant standup response discussion
  // thread, and do nothing if we are.

  return {
    key: makeNotificationToastKey(notificationId),
    autoDismiss: 10,
    message: `${authorName} replied to your response in ${meetingName}.`,
    action: {
      label: 'See the discussion',
      callback: () => {
        navigate({href: getStandupResponseHref(meetingId, response.id)})
      }
    }
  }
}

export default mapResponseRepliedToToast
