import graphql from 'babel-plugin-relay/macro'
import type {ComponentProps} from 'react'
import type {PreloadedQuery} from 'react-relay'
import type {MeetingCalendarLoadedQuery} from '../../__generated__/MeetingCalendarLoadedQuery.graphql'
import usePreloadedQueryOnceLoaded from '../../routing/usePreloadedQueryOnceLoaded'
import MeetingCalendar from './MeetingCalendar'

const query = graphql`
  query MeetingCalendarLoadedQuery {
    viewer {
      ...MeetingCalendar_viewer
    }
  }
`

interface Props extends Omit<ComponentProps<typeof MeetingCalendar>, 'viewerRef'> {
  queryRef: PreloadedQuery<MeetingCalendarLoadedQuery>
}

const MeetingCalendarLoaded = ({queryRef, ...calendarProps}: Props) => {
  const data = usePreloadedQueryOnceLoaded<MeetingCalendarLoadedQuery>(query, queryRef)
  return <MeetingCalendar viewerRef={data?.viewer ?? null} {...calendarProps} />
}

export default MeetingCalendarLoaded
