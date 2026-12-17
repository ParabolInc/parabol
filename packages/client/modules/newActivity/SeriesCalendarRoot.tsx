import seriesCalendarQuery, {
  type SeriesCalendarQuery
} from '../../__generated__/SeriesCalendarQuery.graphql'
import useQueryLoaderNow from '../../hooks/useQueryLoaderNow'
import SeriesCalendar from './SeriesCalendar'

interface Props {
  seriesId: string
}

const SeriesCalendarRoot = ({seriesId}: Props) => {
  const queryRef = useQueryLoaderNow<SeriesCalendarQuery>(
    seriesCalendarQuery,
    {},
    'store-and-network'
  )
  return <SeriesCalendar queryRef={queryRef ?? null} seriesId={seriesId} />
}

export default SeriesCalendarRoot
