import type {HistoryMeetingRow_timelineEvent$key} from '../../../__generated__/HistoryMeetingRow_timelineEvent.graphql'
import type {WhatsNewListRow_whatsNewEntry$key} from '../../../__generated__/WhatsNewListRow_whatsNewEntry.graphql'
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
  timelineEventRef: HistoryMeetingRow_timelineEvent$key
}

export interface HistoryWhatsNewRowData {
  kind: 'whatsNew'
  id: string
  createdAt: string
  burstCandidate: null
  burst: null
  scope: null
  whatsNewEntryRef: WhatsNewListRow_whatsNewEntry$key
}

export type HistoryRow = HistoryNotificationRow | HistoryMeetingRowData | HistoryWhatsNewRowData

export interface HistorySection {
  key: string
  label: string
  rows: readonly HistoryRow[]
}
