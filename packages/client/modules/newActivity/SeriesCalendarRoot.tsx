import seriesCalendarQuery, {
  type SeriesCalendarQuery
} from '../../__generated__/SeriesCalendarQuery.graphql'
import useQueryLoaderNow from '../../hooks/useQueryLoaderNow'
import SeriesCalendar from './SeriesCalendar'

interface Props {
  seriesIds: readonly string[]
}

const SeriesCalendarRoot = ({seriesIds}: Props) => {
  const queryRef = useQueryLoaderNow<SeriesCalendarQuery>(
    seriesCalendarQuery,
    {},
    'store-and-network'
  )
  return <SeriesCalendar queryRef={queryRef ?? null} seriesIds={seriesIds} />
}

export default SeriesCalendarRoot
