import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PastMeetingSummarySection_page$key} from '../../../__generated__/PastMeetingSummarySection_page.graphql'
import NotificationPagePreviewSection from '../pane/NotificationPagePreviewSection'
import PageContentExcerptOfPage from '../pane/PageContentExcerptOfPage'
import getHistoryRowTime from './getHistoryRowTime'

interface Props {
  summaryPage: PastMeetingSummarySection_page$key
}

const PastMeetingSummarySection = ({summaryPage: summaryPageRef}: Props) => {
  const summaryPage = useFragment(
    graphql`
      fragment PastMeetingSummarySection_page on Page {
        createdAt
        ...NotificationPagePreviewSection_page
        ...PageContentExcerptOfPage_page
      }
    `,
    summaryPageRef
  )
  const {createdAt} = summaryPage
  return (
    <NotificationPagePreviewSection
      page={summaryPage}
      label='Summary'
      dateText={
        createdAt
          ? `Created ${getHistoryRowTime(createdAt, Date.now(), {isAlwaysAbsolute: true})}`
          : undefined
      }
      excerpt={<PageContentExcerptOfPage page={summaryPage} />}
    />
  )
}

export default PastMeetingSummarySection
