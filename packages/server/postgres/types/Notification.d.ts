import type {Notification, Pageroleenum} from './pg'

interface BaseNotification {
  id: string
  status: 'CLICKED' | 'READ' | 'UNREAD'
  type: Notification['type']
  userId: string
}

export interface DiscussionMentionedNotification extends BaseNotification {
  type: 'DISCUSSION_MENTIONED'
  meetingId: string
  authorId: string
  commentId: string
  discussionId: string
}

export interface KickedOutNotification extends BaseNotification {
  type: 'KICKED_OUT'
  teamId: string
  evictorUserId: string
}

export interface MeetingAutoEndedNotification extends BaseNotification {
  type: 'MEETING_AUTO_ENDED'
  meetingId: string
  teamId: string
  meetingCount: number
}

export interface MeetingEndingSoonNotification extends BaseNotification {
  type: 'MEETING_ENDING_SOON'
  meetingId: string
  teamId: string
  meetingCount: number
}

export interface MeetingStageTimeLimitEndNotification extends BaseNotification {
  type: 'MEETING_STAGE_TIME_LIMIT_END'
  meetingId: string
}

export interface MentionedNotification extends BaseNotification {
  type: 'MENTIONED'
  senderName: string | null
  senderPicture: string | null
  senderUserId: string
  meetingName: string
  meetingId: string
  retroReflectionId: string | null
  retroDiscussStageIdx: number | null
}

export interface PaymentRejectedNotification extends BaseNotification {
  type: 'PAYMENT_REJECTED'
  orgId: string
  last4: number
  brand: string
}

export interface PromoteToBillingLeaderNotification extends BaseNotification {
  type: 'PROMOTE_TO_BILLING_LEADER'
  orgId: string
}

export interface PromptToJoinOrgNotification extends BaseNotification {
  type: 'PROMPT_TO_JOIN_ORG'
  activeDomain: string
}

export interface RequestToJoinOrgNotification extends BaseNotification {
  type: 'REQUEST_TO_JOIN_ORG'
  domainJoinRequestId: number
  email: string
  name: string
  picture: string
  requestCreatedBy: string
}

export interface ResponseMentionedNotification extends BaseNotification {
  type: 'RESPONSE_MENTIONED'
  responseId: number
  meetingId: string
}

export interface ResponseRepliedNotification extends BaseNotification {
  type: 'RESPONSE_REPLIED'
  meetingId: string
  authorId: string
  commentId: string
}

export interface TaskInvolvesNotification extends BaseNotification {
  type: 'TASK_INVOLVES'
  changeAuthorId: string
  involvement: TaskInvolvement
  taskId: string
  teamId: string
}

export interface TeamArchivedNotification extends BaseNotification {
  type: 'TEAM_ARCHIVED'
  archivorUserId: string
  teamId: string
}

export interface TeamInvitationNotification extends BaseNotification {
  type: 'TEAM_INVITATION'
  invitationId: string
  teamId: string
}

export interface TeamsLimitExceededNotification extends BaseNotification {
  type: 'TEAMS_LIMIT_EXCEEDED'
  orgId: string
  orgName: string
  orgPicture: string | null
}

export interface TeamsLimitReminderNotification extends BaseNotification {
  type: 'TEAMS_LIMIT_REMINDER'
  orgId: string
  orgName: string
  orgPicture: string | null
  scheduledLockAt: Date
}

export interface PageAccessGrantedNotification extends BaseNotification {
  type: 'PAGE_ACCESS_GRANTED'
  ownerId: string
  pageId: number
  role: Pageroleenum
}

export interface PageAccessRequestedNotification extends BaseNotification {
  type: 'PAGE_ACCESS_REQUESTED'
  requestCreatedBy: string
  pageId: number
  role: Pageroleenum
}

export interface PageMentionedNotification extends BaseNotification {
  type: 'PAGE_MENTIONED'
  pageId: number
  authorId: string
}

export interface TeamHealthResponseDueNotification extends BaseNotification {
  type: 'TEAM_HEALTH_RESPONSE_DUE'
  meetingId: string
}

export type AnyNotification =
  | DiscussionMentionedNotification
  | KickedOutNotification
  | MeetingAutoEndedNotification
  | MeetingEndingSoonNotification
  | MeetingStageTimeLimitEndNotification
  | MentionedNotification
  | PageMentionedNotification
  | PaymentRejectedNotification
  | PromoteToBillingLeaderNotification
  | PromptToJoinOrgNotification
  | RequestToJoinOrgNotification
  | ResponseMentionedNotification
  | ResponseRepliedNotification
  | TaskInvolvesNotification
  | TeamArchivedNotification
  | TeamInvitationNotification
  | TeamsLimitExceededNotification
  | TeamsLimitReminderNotification
  | TeamHealthResponseDueNotification
