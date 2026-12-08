import type {NotificationPagePreviewSection_page$key} from '../../../__generated__/NotificationPagePreviewSection_page.graphql'
import NotificationPagePreviewSection from '../pane/NotificationPagePreviewSection'
import getHistoryRowTime from './getHistoryRowTime'

interface Props {
  summaryPage: NotificationPagePreviewSection_page$key
  createdAt: string | null | undefined
}

const PastMeetingSummarySection = ({summaryPage, createdAt}: Props) => (
  <NotificationPagePreviewSection
    page={summaryPage}
    label='Summary'
    dateText={
      createdAt
        ? `Created ${getHistoryRowTime(createdAt, Date.now(), {isAlwaysAbsolute: true})}`
        : undefined
    }
  />
)

export default PastMeetingSummarySection
