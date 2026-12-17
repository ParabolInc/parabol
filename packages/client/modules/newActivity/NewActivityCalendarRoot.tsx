import type {ComponentProps} from 'react'
import newActivityCalendarQuery, {
  type NewActivityCalendarQuery
} from '../../__generated__/NewActivityCalendarQuery.graphql'
import {useQueryLoaderNowWithRetry} from '../../hooks/useQueryLoaderNow'
import NewActivityCalendar from './NewActivityCalendar'

type Props = Omit<ComponentProps<typeof NewActivityCalendar>, 'queryRef' | 'onRefresh'>

// loads every team's meetings while the calendar is open, refreshing what the store already holds
const NewActivityCalendarRoot = (props: Props) => {
  const {queryRef, retry} = useQueryLoaderNowWithRetry<NewActivityCalendarQuery>(
    newActivityCalendarQuery,
    {},
    {fetchPolicy: 'store-and-network'}
  )
  return <NewActivityCalendar queryRef={queryRef ?? null} onRefresh={retry} {...props} />
}

export default NewActivityCalendarRoot
