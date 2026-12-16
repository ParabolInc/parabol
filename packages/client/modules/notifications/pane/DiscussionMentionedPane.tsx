import graphql from 'babel-plugin-relay/macro'
import {lazy, Suspense} from 'react'
import {useFragment} from 'react-relay'
import type {DiscussionMentionedPane_notification$key} from '../../../__generated__/DiscussionMentionedPane_notification.graphql'
import type {DiscussionMentionedPane_viewer$key} from '../../../__generated__/DiscussionMentionedPane_viewer.graphql'
import MeetingCard from '../../../components/MeetingCard'
import getDiscussionTopicLabel from './getDiscussionTopicLabel'
import getReplyAvailability from './getReplyAvailability'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPaneSection from './NotificationPaneSection'
import NotificationReplyClosedNote from './NotificationReplyClosedNote'

const NotificationCommentThread = lazy(
  () => import(/* webpackChunkName: 'NotificationCommentThread' */ './NotificationCommentThread')
)
const NotificationReplyComposer = lazy(
  () => import(/* webpackChunkName: 'NotificationReplyComposer' */ './NotificationReplyComposer')
)

interface Props {
  notification: DiscussionMentionedPane_notification$key
  viewer: DiscussionMentionedPane_viewer$key
}

const DiscussionMentionedPane = ({notification: notificationRef, viewer: viewerRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment DiscussionMentionedPane_notification on NotifyDiscussionMentioned {
        comment {
          id
          threadParentId
          isActive
          createdByUser {
            id
            preferredName
          }
          ...ThreadedCommentBase_comment
        }
        meeting {
          name
          meetingType
          endedAt
          viewerMeetingMember {
            id
          }
          ...MeetingCard_meeting
        }
        discussion {
          stage {
            ... on RetroDiscussStage {
              reflectionGroup {
                title
              }
            }
          }
          ...NotificationCommentThread_discussion
          ...NotificationReplyComposer_discussion
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const viewer = useFragment(
    graphql`
      fragment DiscussionMentionedPane_viewer on User {
        ...NotificationCommentThread_viewer
        ...NotificationReplyComposer_viewer
      }
    `,
    viewerRef
  )
  const {comment, meeting, discussion} = notification
  const availability = getReplyAvailability({
    meetingType: meeting.meetingType,
    endedAt: meeting.endedAt,
    isViewerInMeeting: !!meeting.viewerMeetingMember,
    isCommentActive: comment.isActive,
    isAnswerShared: true
  })
  const isReplyOpen = availability === 'open'
  return (
    <NotificationGenericPane notification={notification}>
      <Suspense fallback={null}>
        <NotificationPaneSection label={getDiscussionTopicLabel(discussion.stage)}>
          <NotificationCommentThread
            discussion={discussion}
            viewer={viewer}
            comment={comment}
            hasItemBefore
            canReply={isReplyOpen}
          >
            {isReplyOpen ? (
              <NotificationReplyComposer
                discussion={discussion}
                viewer={viewer}
                replyTarget={comment}
              />
            ) : (
              <NotificationReplyClosedNote availability={availability} meetingName={meeting.name} />
            )}
          </NotificationCommentThread>
        </NotificationPaneSection>
        <NotificationPaneSection label='Meeting'>
          <MeetingCard meeting={meeting} />
        </NotificationPaneSection>
      </Suspense>
    </NotificationGenericPane>
  )
}

export default DiscussionMentionedPane
