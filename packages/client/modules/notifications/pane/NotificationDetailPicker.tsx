import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {NotificationDetailPicker_notification$key} from '../../../__generated__/NotificationDetailPicker_notification.graphql'
import type {NotificationDetailPicker_viewer$key} from '../../../__generated__/NotificationDetailPicker_viewer.graphql'
import type {NotificationBurst} from '../groupNotificationBursts'
import DiscussionMentionedPane from './DiscussionMentionedPane'
import KickedOutPane from './KickedOutPane'
import MeetingStageTimeLimitEndPane from './MeetingStageTimeLimitEndPane'
import NotificationGenericPane from './NotificationGenericPane'
import PageAccessGrantedPane from './PageAccessGrantedPane'
import PageAccessRequestedPane from './PageAccessRequestedPane'
import PageMentionedPane from './PageMentionedPane'
import PaymentRejectedPane from './PaymentRejectedPane'
import PromoteToBillingLeaderPane from './PromoteToBillingLeaderPane'
import PromptToJoinOrgPane from './PromptToJoinOrgPane'
import RequestToJoinOrgPane from './RequestToJoinOrgPane'
import ResponseMentionedPane from './ResponseMentionedPane'
import ResponseRepliedPane from './ResponseRepliedPane'
import TaskInvolvesPane from './TaskInvolvesPane'
import TeamArchivedPane from './TeamArchivedPane'
import TeamHealthResponseDuePane from './TeamHealthResponseDuePane'
import TeamInvitationPane from './TeamInvitationPane'

interface Props {
  notification: NotificationDetailPicker_notification$key
  viewer: NotificationDetailPicker_viewer$key
  burst: NotificationBurst | null
}

const NotificationDetailPicker = (props: Props) => {
  const {notification: notificationRef, viewer: viewerRef, burst} = props
  const notification = useFragment(
    graphql`
      fragment NotificationDetailPicker_notification on Notification {
        ...MeetingStageTimeLimitEndPane_notification @alias
        ...TeamHealthResponseDuePane_notification @alias
        ...TeamArchivedPane_notification @alias
        ...PromoteToBillingLeaderPane_notification @alias
        ...PaymentRejectedPane_notification @alias
        ...KickedOutPane_notification @alias
        ...PageAccessGrantedPane_notification @alias
        ...PageAccessRequestedPane_notification @alias
        ...PageMentionedPane_notification @alias
        ...TaskInvolvesPane_notification @alias
        ...TeamInvitationPane_notification @alias
        ...PromptToJoinOrgPane_notification @alias
        ...RequestToJoinOrgPane_notification @alias
        ...DiscussionMentionedPane_notification @alias
        ...ResponseMentionedPane_notification @alias
        ...ResponseRepliedPane_notification @alias
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const viewer = useFragment(
    graphql`
      fragment NotificationDetailPicker_viewer on User {
        ...TeamArchivedPane_viewer
        ...KickedOutPane_viewer
        ...TeamInvitationPane_viewer
        ...DiscussionMentionedPane_viewer
        ...ResponseMentionedPane_viewer
        ...ResponseRepliedPane_viewer
      }
    `,
    viewerRef
  )
  const {
    MeetingStageTimeLimitEndPane_notification: meetingStageTimeLimitEnd,
    TeamHealthResponseDuePane_notification: teamHealthResponseDue,
    TeamArchivedPane_notification: teamArchived,
    PromoteToBillingLeaderPane_notification: promoteToBillingLeader,
    PaymentRejectedPane_notification: paymentRejected,
    KickedOutPane_notification: kickedOut,
    PageAccessGrantedPane_notification: pageAccessGranted,
    PageAccessRequestedPane_notification: pageAccessRequested,
    PageMentionedPane_notification: pageMentioned,
    TaskInvolvesPane_notification: taskInvolves,
    TeamInvitationPane_notification: teamInvitation,
    PromptToJoinOrgPane_notification: promptToJoinOrg,
    RequestToJoinOrgPane_notification: requestToJoinOrg,
    DiscussionMentionedPane_notification: discussionMentioned,
    ResponseMentionedPane_notification: responseMentioned,
    ResponseRepliedPane_notification: responseReplied
  } = notification
  if (meetingStageTimeLimitEnd)
    return <MeetingStageTimeLimitEndPane notification={meetingStageTimeLimitEnd} />
  if (teamHealthResponseDue)
    return <TeamHealthResponseDuePane notification={teamHealthResponseDue} />
  if (teamArchived) return <TeamArchivedPane notification={teamArchived} viewer={viewer} />
  if (promoteToBillingLeader)
    return <PromoteToBillingLeaderPane notification={promoteToBillingLeader} />
  if (paymentRejected) return <PaymentRejectedPane notification={paymentRejected} />
  if (kickedOut) return <KickedOutPane notification={kickedOut} viewer={viewer} burst={burst} />
  if (pageAccessGranted) return <PageAccessGrantedPane notification={pageAccessGranted} />
  if (pageAccessRequested) return <PageAccessRequestedPane notification={pageAccessRequested} />
  if (pageMentioned) return <PageMentionedPane notification={pageMentioned} />
  if (taskInvolves) return <TaskInvolvesPane notification={taskInvolves} />
  if (teamInvitation) return <TeamInvitationPane notification={teamInvitation} viewer={viewer} />
  if (promptToJoinOrg) return <PromptToJoinOrgPane notification={promptToJoinOrg} />
  if (requestToJoinOrg) return <RequestToJoinOrgPane notification={requestToJoinOrg} />
  if (discussionMentioned)
    return <DiscussionMentionedPane notification={discussionMentioned} viewer={viewer} />
  if (responseMentioned)
    return <ResponseMentionedPane notification={responseMentioned} viewer={viewer} />
  if (responseReplied) return <ResponseRepliedPane notification={responseReplied} viewer={viewer} />
  return <NotificationGenericPane notification={notification} burst={burst} />
}

export default NotificationDetailPicker
