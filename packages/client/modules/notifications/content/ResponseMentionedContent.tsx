import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {ResponseMentionedContent_notification$key} from '~/__generated__/ResponseMentionedContent_notification.graphql'
import getStandupResponseHref from '../../../utils/meetings/getStandupResponseHref'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: ResponseMentionedContent_notification$key
  children: NotificationContentRender
}

const ResponseMentionedContent = ({notification: notificationRef, children}: Props) => {
  const {response, meeting} = useFragment(
    graphql`
      fragment ResponseMentionedContent_notification on NotifyResponseMentioned {
        response {
          id
          user {
            preferredName
            picture
          }
        }
        meeting {
          id
          name
          team {
            name
          }
        }
      }
    `,
    notificationRef
  )
  const {preferredName, picture} = response.user
  return children({
    avatar: {kind: 'person', name: preferredName, picture},
    message: (
      <>
        <b>{preferredName}</b> mentioned you in their response in <b>{meeting.name}</b>
      </>
    ),
    place: meeting.team.name,
    action: {label: 'See their response', href: getStandupResponseHref(meeting.id, response.id)}
  })
}

export default ResponseMentionedContent
