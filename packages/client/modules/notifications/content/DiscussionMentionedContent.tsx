import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {DiscussionMentionedContent_notification$key} from '~/__generated__/DiscussionMentionedContent_notification.graphql'
import getMentionedDiscussionHref from '../../../utils/meetings/getMentionedDiscussionHref'
import type {NotificationAvatarSource, NotificationContentRender} from './NotificationContent'

interface Props {
  notification: DiscussionMentionedContent_notification$key
  children: NotificationContentRender
}

const DiscussionMentionedContent = ({notification: notificationRef, children}: Props) => {
  const {author, meeting, discussion} = useFragment(
    graphql`
      fragment DiscussionMentionedContent_notification on NotifyDiscussionMentioned {
        author {
          preferredName
          picture
        }
        meeting {
          id
          name
          team {
            name
          }
          ...fromStageIdToUrl_meeting
        }
        discussion {
          stage {
            __typename
            id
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
        <b>{authorName}</b> mentioned you in a discussion in <b>{meeting.name}</b>
      </>
    ),
    place: meeting.team.name,
    action: {
      label: 'Open discussion',
      href: getMentionedDiscussionHref(meeting.id, meeting, discussion.stage)
    }
  })
}

export default DiscussionMentionedContent
