import type {HistoryMeetingRow_timelineEvent$key} from '../../../__generated__/HistoryMeetingRow_timelineEvent.graphql'
import type {TimelineEvent_timelineEvent$key} from '../../../__generated__/TimelineEvent_timelineEvent.graphql'
import type {NotificationScope} from '../getNotificationScope'
import type {InboxNotification} from '../useInboxNotifications'

export type HistoryNotificationRow = InboxNotification & {kind: 'notification'}

export interface HistoryMeetingRowData {
  kind: 'meeting'
  id: string
  createdAt: string
  burstCandidate: null
  burst: null
  scope: NotificationScope
  timelineEventRef: TimelineEvent_timelineEvent$key & HistoryMeetingRow_timelineEvent$key
}

export type HistoryRow = HistoryNotificationRow | HistoryMeetingRowData

export interface HistorySection {
  key: string
  label: string
  rows: readonly HistoryRow[]
}
