import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {NotificationContentPicker_notification$key} from '~/__generated__/NotificationContentPicker_notification.graphql'
import type {NotificationBurst} from '../groupNotificationBursts'
import DiscussionMentionedContent from './DiscussionMentionedContent'
import KickedOutContent from './KickedOutContent'
import MeetingAutoEndedContent from './MeetingAutoEndedContent'
import MeetingEndingSoonContent from './MeetingEndingSoonContent'
import MeetingStageTimeLimitEndContent from './MeetingStageTimeLimitEndContent'
import type {NotificationContentRender} from './NotificationContent'
import PageAccessGrantedContent from './PageAccessGrantedContent'
import PageAccessRequestedContent from './PageAccessRequestedContent'
import PageMentionedContent from './PageMentionedContent'
import PaymentRejectedContent from './PaymentRejectedContent'
import PromoteToBillingLeaderContent from './PromoteToBillingLeaderContent'
import PromptToJoinOrgContent from './PromptToJoinOrgContent'
import RequestToJoinOrgContent from './RequestToJoinOrgContent'
import ResponseMentionedContent from './ResponseMentionedContent'
import ResponseRepliedContent from './ResponseRepliedContent'
import TaskInvolvesContent from './TaskInvolvesContent'
import TeamArchivedContent from './TeamArchivedContent'
import TeamHealthResponseDueContent from './TeamHealthResponseDueContent'
import TeamInvitationContent from './TeamInvitationContent'

interface Props {
  notification: NotificationContentPicker_notification$key
  burst?: NotificationBurst | null
  children: NotificationContentRender
}

const NotificationContentPicker = ({notification: notificationRef, burst, children}: Props) => {
  const notification = useFragment(
    graphql`
      fragment NotificationContentPicker_notification on Notification {
        type
        ...DiscussionMentionedContent_notification @alias
        ...KickedOutContent_notification @alias
        ...MeetingAutoEndedContent_notification @alias
        ...MeetingEndingSoonContent_notification @alias
        ...MeetingStageTimeLimitEndContent_notification @alias
        ...PageAccessGrantedContent_notification @alias
        ...PageAccessRequestedContent_notification @alias
        ...PageMentionedContent_notification @alias
        ...PaymentRejectedContent_notification @alias
        ...PromoteToBillingLeaderContent_notification @alias
        ...PromptToJoinOrgContent_notification @alias
        ...RequestToJoinOrgContent_notification @alias
        ...ResponseMentionedContent_notification @alias
        ...ResponseRepliedContent_notification @alias
        ...TaskInvolvesContent_notification @alias
        ...TeamArchivedContent_notification @alias
        ...TeamHealthResponseDueContent_notification @alias
        ...TeamInvitationContent_notification @alias
      }
    `,
    notificationRef
  )
  const {
    DiscussionMentionedContent_notification: discussionMentioned,
    KickedOutContent_notification: kickedOut,
    MeetingAutoEndedContent_notification: meetingAutoEnded,
    MeetingEndingSoonContent_notification: meetingEndingSoon,
    MeetingStageTimeLimitEndContent_notification: meetingStageTimeLimitEnd,
    PageAccessGrantedContent_notification: pageAccessGranted,
    PageAccessRequestedContent_notification: pageAccessRequested,
    PageMentionedContent_notification: pageMentioned,
    PaymentRejectedContent_notification: paymentRejected,
    PromoteToBillingLeaderContent_notification: promoteToBillingLeader,
    PromptToJoinOrgContent_notification: promptToJoinOrg,
    RequestToJoinOrgContent_notification: requestToJoinOrg,
    ResponseMentionedContent_notification: responseMentioned,
    ResponseRepliedContent_notification: responseReplied,
    TaskInvolvesContent_notification: taskInvolves,
    TeamArchivedContent_notification: teamArchived,
    TeamHealthResponseDueContent_notification: teamHealthResponseDue,
    TeamInvitationContent_notification: teamInvitation
  } = notification
  if (discussionMentioned)
    return (
      <DiscussionMentionedContent notification={discussionMentioned}>
        {children}
      </DiscussionMentionedContent>
    )
  if (kickedOut)
    return (
      <KickedOutContent notification={kickedOut} burst={burst}>
        {children}
      </KickedOutContent>
    )
  if (meetingAutoEnded)
    return (
      <MeetingAutoEndedContent notification={meetingAutoEnded}>{children}</MeetingAutoEndedContent>
    )
  if (meetingEndingSoon)
    return (
      <MeetingEndingSoonContent notification={meetingEndingSoon}>
        {children}
      </MeetingEndingSoonContent>
    )
  if (meetingStageTimeLimitEnd)
    return (
      <MeetingStageTimeLimitEndContent notification={meetingStageTimeLimitEnd}>
        {children}
      </MeetingStageTimeLimitEndContent>
    )
  if (pageAccessGranted)
    return (
      <PageAccessGrantedContent notification={pageAccessGranted}>
        {children}
      </PageAccessGrantedContent>
    )
  if (pageAccessRequested)
    return (
      <PageAccessRequestedContent notification={pageAccessRequested}>
        {children}
      </PageAccessRequestedContent>
    )
  if (pageMentioned)
    return <PageMentionedContent notification={pageMentioned}>{children}</PageMentionedContent>
  if (paymentRejected)
    return (
      <PaymentRejectedContent notification={paymentRejected}>{children}</PaymentRejectedContent>
    )
  if (promoteToBillingLeader)
    return (
      <PromoteToBillingLeaderContent notification={promoteToBillingLeader}>
        {children}
      </PromoteToBillingLeaderContent>
    )
  if (promptToJoinOrg)
    return (
      <PromptToJoinOrgContent notification={promptToJoinOrg}>{children}</PromptToJoinOrgContent>
    )
  if (requestToJoinOrg)
    return (
      <RequestToJoinOrgContent notification={requestToJoinOrg}>{children}</RequestToJoinOrgContent>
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
  if (teamArchived)
    return <TeamArchivedContent notification={teamArchived}>{children}</TeamArchivedContent>
  if (teamHealthResponseDue)
    return (
      <TeamHealthResponseDueContent notification={teamHealthResponseDue}>
        {children}
      </TeamHealthResponseDueContent>
    )
  if (teamInvitation)
    return <TeamInvitationContent notification={teamInvitation}>{children}</TeamInvitationContent>
  return null
}

export default NotificationContentPicker
