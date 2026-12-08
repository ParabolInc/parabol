import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {PastMeetingSummaryExcerptQuery} from '../../../__generated__/PastMeetingSummaryExcerptQuery.graphql'
import PageContentExcerpt from '../pane/PageContentExcerpt'

interface Props {
  queryRef: PreloadedQuery<PastMeetingSummaryExcerptQuery>
}

const query = graphql`
  query PastMeetingSummaryExcerptQuery($timelineEventId: ID!) {
    viewer {
      timelineEvent(id: $timelineEventId) {
        ... on TimelineEventCompletedRetroMeeting {
          meeting {
            summaryPage {
              content(format: markdown)
            }
          }
        }
        ... on TimelineEventCompletedActionMeeting {
          meeting {
            summaryPage {
              content(format: markdown)
            }
          }
        }
        ... on TimelineEventTeamPromptComplete {
          meeting {
            summaryPage {
              content(format: markdown)
            }
          }
        }
        ... on TimelineEventPokerComplete {
          meeting {
            summaryPage {
              content(format: markdown)
            }
          }
        }
        ... on TimelineEventTeamHealthComplete {
          meeting {
            summaryPage {
              content(format: markdown)
            }
          }
        }
      }
    }
  }
`

const PastMeetingSummaryExcerpt = ({queryRef}: Props) => {
  const {viewer} = usePreloadedQuery<PastMeetingSummaryExcerptQuery>(query, queryRef)
  const content = viewer.timelineEvent?.meeting?.summaryPage?.content
  return content ? <PageContentExcerpt markdown={content} /> : null
}

export default PastMeetingSummaryExcerpt
