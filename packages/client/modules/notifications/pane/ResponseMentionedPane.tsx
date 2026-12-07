import type {Editor} from '@tiptap/core'
import graphql from 'babel-plugin-relay/macro'
import {lazy, Suspense, useRef} from 'react'
import {useFragment} from 'react-relay'
import type {ResponseMentionedPane_notification$key} from '../../../__generated__/ResponseMentionedPane_notification.graphql'
import type {ResponseMentionedPane_viewer$key} from '../../../__generated__/ResponseMentionedPane_viewer.graphql'
import {TEAM_UPDATES_COLUMN} from '../../../components/TeamPrompt/structured/teamUpdatesLayout'
import getStandupResponseHref from '../../../utils/meetings/getStandupResponseHref'
import getReplyAvailability from './getReplyAvailability'
import getResponseStage from './getResponseStage'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationReplyClosedNote from './NotificationReplyClosedNote'

const NotificationResponseCard = lazy(
  () => import(/* webpackChunkName: 'NotificationResponseCard' */ './NotificationResponseCard')
)
const NotificationReplyComposer = lazy(
  () => import(/* webpackChunkName: 'NotificationReplyComposer' */ './NotificationReplyComposer')
)

interface Props {
  notification: ResponseMentionedPane_notification$key
  viewer: ResponseMentionedPane_viewer$key
}

const ResponseMentionedPane = ({notification: notificationRef, viewer: viewerRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment ResponseMentionedPane_notification on NotifyResponseMentioned {
        response {
          id
          userId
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
      fragment ResponseMentionedPane_viewer on User {
        ...NotificationReplyComposer_viewer
      }
    `,
    viewerRef
  )
  const editorRef = useRef<Editor | null>(null)
  const {response, meeting} = notification
  const {stage, isShared} = getResponseStage(
    meeting.phases.flatMap(({stages}) => stages ?? []),
    response.userId,
    response.id
  )
  const availability = getReplyAvailability({
    meetingType: meeting.meetingType,
    endedAt: meeting.endedAt,
    isViewerInMeeting: !!meeting.viewerMeetingMember,
    isCommentActive: true,
    isAnswerShared: isShared
  })
  return (
    <NotificationGenericPane notification={notification}>
      <Suspense fallback={null}>
        <NotificationResponseCard
          stage={stage}
          isShared={isShared}
          prompts={meeting.prompts}
          label='Response'
          editorRef={editorRef}
          discussionHref={getStandupResponseHref(meeting.id, response.id)}
        />
        {stage && (
          <div className={TEAM_UPDATES_COLUMN}>
            {availability === 'open' ? (
              <NotificationReplyComposer
                discussion={stage.discussion}
                viewer={viewer}
                replyTarget={null}
                editorRef={editorRef}
              />
            ) : (
              <NotificationReplyClosedNote availability={availability} meetingName={meeting.name} />
            )}
          </div>
        )}
      </Suspense>
    </NotificationGenericPane>
  )
}

export default ResponseMentionedPane
