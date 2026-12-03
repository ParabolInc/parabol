import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {NotificationContentPicker_notification$key} from '~/__generated__/NotificationContentPicker_notification.graphql'
import DiscussionMentionedContent from './DiscussionMentionedContent'
import MeetingStageTimeLimitEndContent from './MeetingStageTimeLimitEndContent'
import type {NotificationContentRender} from './NotificationContent'
import ResponseMentionedContent from './ResponseMentionedContent'
import ResponseRepliedContent from './ResponseRepliedContent'
import TaskInvolvesContent from './TaskInvolvesContent'
import TeamHealthResponseDueContent from './TeamHealthResponseDueContent'

interface Props {
  notification: NotificationContentPicker_notification$key
  children: NotificationContentRender
}

const NotificationContentPicker = ({notification: notificationRef, children}: Props) => {
  const notification = useFragment(
    graphql`
      fragment NotificationContentPicker_notification on Notification {
        type
        ...DiscussionMentionedContent_notification @alias
        ...MeetingStageTimeLimitEndContent_notification @alias
        ...ResponseMentionedContent_notification @alias
        ...ResponseRepliedContent_notification @alias
        ...TaskInvolvesContent_notification @alias
        ...TeamHealthResponseDueContent_notification @alias
      }
    `,
    notificationRef
  )
  const {
    DiscussionMentionedContent_notification: discussionMentioned,
    MeetingStageTimeLimitEndContent_notification: meetingStageTimeLimitEnd,
    ResponseMentionedContent_notification: responseMentioned,
    ResponseRepliedContent_notification: responseReplied,
    TaskInvolvesContent_notification: taskInvolves,
    TeamHealthResponseDueContent_notification: teamHealthResponseDue
  } = notification
  if (discussionMentioned)
    return (
      <DiscussionMentionedContent notification={discussionMentioned}>
        {children}
      </DiscussionMentionedContent>
    )
  if (meetingStageTimeLimitEnd)
    return (
      <MeetingStageTimeLimitEndContent notification={meetingStageTimeLimitEnd}>
        {children}
      </MeetingStageTimeLimitEndContent>
    )
  if (responseMentioned)
    return (
      <ResponseMentionedContent notification={responseMentioned}>
        {children}
      </ResponseMentionedContent>
    )
  if (responseReplied)
    return (
      <ResponseRepliedContent notification={responseReplied}>{children}</ResponseRepliedContent>
    )
  if (taskInvolves)
    return <TaskInvolvesContent notification={taskInvolves}>{children}</TaskInvolvesContent>
  if (teamHealthResponseDue)
    return (
      <TeamHealthResponseDueContent notification={teamHealthResponseDue}>
        {children}
      </TeamHealthResponseDueContent>
    )
  return null
}

export default NotificationContentPicker
