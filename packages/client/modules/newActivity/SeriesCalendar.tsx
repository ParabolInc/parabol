import * as RadixDialog from '@radix-ui/react-dialog'
import graphql from 'babel-plugin-relay/macro'
import dayjs from 'dayjs'
import type {PreloadedQuery} from 'react-relay'
import type {SeriesCalendarQuery} from '../../__generated__/SeriesCalendarQuery.graphql'
import usePreloadedQueryOnceLoaded from '../../routing/usePreloadedQueryOnceLoaded'
import {Close} from '../../ui/icons'
import MeetingCalendarView from './MeetingCalendarView'

const query = graphql`
  query SeriesCalendarQuery {
    viewer {
      ...MeetingCalendarView_viewer
    }
  }
`

interface Props {
  queryRef: PreloadedQuery<SeriesCalendarQuery> | null
  seriesIds: readonly string[]
}

// every meeting of the viewer's teams, opened on one series' next meeting to change how it repeats
const SeriesCalendar = ({queryRef, seriesIds}: Props) => {
  const data = usePreloadedQueryOnceLoaded<SeriesCalendarQuery>(query, queryRef)
  return (
    <MeetingCalendarView
      viewerRef={data?.viewer ?? null}
      now={dayjs()}
      initialDate={null}
      proposal={null}
      onPickSlot={undefined}
      focusedSeriesIds={seriesIds}
      leading={
        <RadixDialog.Title className='m-0 mr-2 font-semibold text-lg'>Calendar</RadixDialog.Title>
      }
      trailing={
        <RadixDialog.Close
          aria-label='Close'
          className='flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-fg-secondary hover:bg-surface-hover md:size-9'
        >
          <Close className='text-[20px]' />
        </RadixDialog.Close>
      }
    />
  )
}

export default SeriesCalendar
