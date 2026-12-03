import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {ResponseRepliedContent_notification$key} from '~/__generated__/ResponseRepliedContent_notification.graphql'
import getStandupResponseHref from '../../../utils/meetings/getStandupResponseHref'
import type {NotificationAvatarSource, NotificationContentRender} from './NotificationContent'

interface Props {
  notification: ResponseRepliedContent_notification$key
  children: NotificationContentRender
}

const ResponseRepliedContent = ({notification: notificationRef, children}: Props) => {
  const {author, response, meeting} = useFragment(
    graphql`
      fragment ResponseRepliedContent_notification on NotifyResponseReplied {
        author {
          preferredName
          picture
        }
        response {
          id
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
  const authorName = author?.preferredName ?? 'Anonymous'
  const avatar: NotificationAvatarSource = author
    ? {kind: 'person', name: authorName, picture: author.picture}
    : {kind: 'anonymous'}
  return children({
    avatar,
    message: (
      <>
        <b>{authorName}</b> replied to your response in <b>{meeting.name}</b>
      </>
    ),
    place: meeting.team.name,
    action: {label: 'See the discussion', href: getStandupResponseHref(meeting.id, response.id)}
  })
}

export default ResponseRepliedContent
