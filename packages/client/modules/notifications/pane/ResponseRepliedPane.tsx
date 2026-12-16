import type {Editor} from '@tiptap/core'
import graphql from 'babel-plugin-relay/macro'
import {lazy, Suspense, useRef} from 'react'
import {useFragment} from 'react-relay'
import type {ResponseRepliedPane_notification$key} from '../../../__generated__/ResponseRepliedPane_notification.graphql'
import type {ResponseRepliedPane_viewer$key} from '../../../__generated__/ResponseRepliedPane_viewer.graphql'
import useAtmosphere from '../../../hooks/useAtmosphere'
import getStandupResponseHref from '../../../utils/meetings/getStandupResponseHref'
import getReplyAvailability from './getReplyAvailability'
import getResponseStage from './getResponseStage'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPaneSection from './NotificationPaneSection'
import NotificationReplyClosedNote from './NotificationReplyClosedNote'

const NotificationResponseCard = lazy(
  () => import(/* webpackChunkName: 'NotificationResponseCard' */ './NotificationResponseCard')
)
const NotificationCommentThread = lazy(
  () => import(/* webpackChunkName: 'NotificationCommentThread' */ './NotificationCommentThread')
)
const NotificationReplyComposer = lazy(
  () => import(/* webpackChunkName: 'NotificationReplyComposer' */ './NotificationReplyComposer')
)

interface Props {
  notification: ResponseRepliedPane_notification$key
  viewer: ResponseRepliedPane_viewer$key
}

const ResponseRepliedPane = ({notification: notificationRef, viewer: viewerRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment ResponseRepliedPane_notification on NotifyResponseReplied {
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
        response {
          id
        }
        meeting {
          id
          name
          meetingType
          endedAt
          viewerMeetingMember {
            id
          }
          prompts {
            id
            question
            groupColor
          }
          phases {
            ... on TeamPromptResponsesPhase {
              stages {
                id
                teamMember {
                  userId
                }
                responses {
                  id
                  sharedAt
                  updatedAt
                }
                discussion {
                  ...NotificationCommentThread_discussion
                  ...NotificationReplyComposer_discussion
                }
                ...TeamPromptSharedResponseCard_stage
              }
            }
          }
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const viewer = useFragment(
    graphql`
      fragment ResponseRepliedPane_viewer on User {
        ...NotificationCommentThread_viewer
        ...NotificationReplyComposer_viewer
      }
    `,
    viewerRef
  )
  const {viewerId} = useAtmosphere()
  const editorRef = useRef<Editor | null>(null)
  const {comment, response, meeting} = notification
  const {stage, isShared} = getResponseStage(
    meeting.phases.flatMap(({stages}) => stages ?? []),
    viewerId,
    null
  )
  const availability = getReplyAvailability({
    meetingType: meeting.meetingType,
    endedAt: meeting.endedAt,
    isViewerInMeeting: !!meeting.viewerMeetingMember,
    isCommentActive: comment.isActive,
    isAnswerShared: isShared
  })
  const isReplyOpen = availability === 'open'
  return (
    <NotificationGenericPane notification={notification}>
      <Suspense fallback={null}>
        <NotificationResponseCard
          stage={stage}
          isShared={isShared}
          prompts={meeting.prompts}
          label='Your response'
          title='You'
          editorRef={editorRef}
          discussionHref={getStandupResponseHref(meeting.id, response.id)}
        />
        {stage && (
          <NotificationPaneSection label='Reply'>
            <NotificationCommentThread
              discussion={stage.discussion}
              viewer={viewer}
              comment={comment}
              hasItemBefore={false}
              canReply={isReplyOpen}
            >
              {isReplyOpen ? (
                <NotificationReplyComposer
                  discussion={stage.discussion}
                  viewer={viewer}
                  replyTarget={comment}
                  editorRef={editorRef}
                />
              ) : (
                <NotificationReplyClosedNote
                  availability={availability}
                  meetingName={meeting.name}
                />
              )}
            </NotificationCommentThread>
          </NotificationPaneSection>
        )}
      </Suspense>
    </NotificationGenericPane>
  )
}

export default ResponseRepliedPane
