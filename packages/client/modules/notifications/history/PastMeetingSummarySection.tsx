import type {NotificationPagePreviewSection_page$key} from '../../../__generated__/NotificationPagePreviewSection_page.graphql'
import NotificationPagePreviewSection from '../pane/NotificationPagePreviewSection'
import getHistoryRowTime from './getHistoryRowTime'
import PastMeetingSummaryExcerptRoot from './PastMeetingSummaryExcerptRoot'

interface Props {
  summaryPage: NotificationPagePreviewSection_page$key
  createdAt: string | null | undefined
  timelineEventId: string
}

const PastMeetingSummarySection = ({summaryPage, createdAt, timelineEventId}: Props) => (
  <NotificationPagePreviewSection
    page={summaryPage}
    label='Summary'
    dateText={
      createdAt
        ? `Created ${getHistoryRowTime(createdAt, Date.now(), {isAlwaysAbsolute: true})}`
        : undefined
    }
    excerpt={<PastMeetingSummaryExcerptRoot timelineEventId={timelineEventId} />}
  />
)

export default PastMeetingSummarySection
