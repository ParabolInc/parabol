import type {TimelineEvent as TimelineEventDB} from '../../../postgres/types'
import type {AnyNotification as AnyNotificationDB} from '../../../postgres/types/Notification'
import type {Notification} from '../../../postgres/types/pg'
import type {UserWhatsNewEntry} from '../../../whatsNew/getWhatsNewForUser'
import type {HistoryItemResolvers} from '../resolverTypes'
import type {SupportThreadSource} from './SupportThread'
import {timelineEventTypename} from './TimelineEvent'

export type HistoryItemSource =
  | (TimelineEventDB & {historySource: 'timeline'; cursorCreatedAt?: string})
  | (AnyNotificationDB & {historySource: 'notification'; cursorCreatedAt?: string})
  | (UserWhatsNewEntry & {historySource: 'whatsNew'; id: string; cursorCreatedAt?: string})
  | (SupportThreadSource & {historySource: 'supportThread'})

export const NOTIFICATION_TYPENAMES = {
  DISCUSSION_MENTIONED: 'NotifyDiscussionMentioned',
  KICKED_OUT: 'NotifyKickedOut',
  MEETING_AUTO_ENDED: 'NotifyMeetingAutoEnded',
  MEETING_ENDING_SOON: 'NotifyMeetingEndingSoon',
  MEETING_STAGE_TIME_LIMIT_END: 'NotificationMeetingStageTimeLimitEnd',
  MENTIONED: 'NotifyMentioned',
  PAGE_ACCESS_GRANTED: 'NotifyPageAccessGranted',
  PAGE_ACCESS_REQUESTED: 'NotifyPageAccessRequested',
  PAGE_MENTIONED: 'NotifyPageMentioned',
  PAYMENT_REJECTED: 'NotifyPaymentRejected',
  PROMOTE_TO_BILLING_LEADER: 'NotifyPromoteToOrgLeader',
  PROMPT_TO_JOIN_ORG: 'NotifyPromptToJoinOrg',
  REQUEST_TO_JOIN_ORG: 'NotifyRequestToJoinOrg',
  RESPONSE_MENTIONED: 'NotifyResponseMentioned',
  RESPONSE_REPLIED: 'NotifyResponseReplied',
  TASK_INVOLVES: 'NotifyTaskInvolves',
  TEAM_ARCHIVED: 'NotifyTeamArchived',
  TEAM_HEALTH_RESPONSE_DUE: 'NotifyTeamHealthResponseDue',
  TEAM_INVITATION: 'NotificationTeamInvitation',
  TEAMS_LIMIT_EXCEEDED: 'NotifyTeamsLimitExceeded',
  TEAMS_LIMIT_REMINDER: 'NotifyTeamsLimitReminder'
} as const satisfies Record<Notification['type'], string>

const HistoryItem: HistoryItemResolvers = {
  __resolveType: (item) => {
    if (item.historySource === 'whatsNew') return 'WhatsNewEntry'
    if (item.historySource === 'supportThread') return 'SupportThread'
    return item.historySource === 'notification'
      ? NOTIFICATION_TYPENAMES[item.type]
      : timelineEventTypename(item.type)
  }
}

export default HistoryItem
