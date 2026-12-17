import graphql from 'babel-plugin-relay/macro'
import dayjs, {type Dayjs} from 'dayjs'
import {useState} from 'react'
import type {PreloadedQuery} from 'react-relay'
import type {NewActivityCalendarQuery} from '../../__generated__/NewActivityCalendarQuery.graphql'
import type {NewMeetingPopover_team$key} from '../../__generated__/NewMeetingPopover_team.graphql'
import usePreloadedQueryOnceLoaded from '../../routing/usePreloadedQueryOnceLoaded'
import {Close} from '../../ui/icons'
import MeetingCalendarView from './MeetingCalendarView'
import type {MeetingPickers} from './meetingPickers'
import NewMeetingPopover from './NewMeetingPopover'
import type {MeetingRecurrence, PendingMeeting} from './pendingMeeting'

const query = graphql`
  query NewActivityCalendarQuery {
    viewer {
      ...MeetingCalendarView_viewer
    }
  }
`

interface Props {
  queryRef: PreloadedQuery<NewActivityCalendarQuery> | null
  onRefresh: () => void
  pending: PendingMeeting | null
  teamRef: NewMeetingPopover_team$key | null
  pickers: MeetingPickers
  onPickSlot: (start: Dayjs) => void
  onRecurrenceChange: (recurrence: MeetingRecurrence) => void
  onCancelPending: () => void
  onClose: () => void
}

// New Activity's calendar, in the example meeting's place. It draws before its query answers, and
// a refetch, as after a schedule, leaves the last answer up until it answers
const NewActivityCalendar = (props: Props) => {
  const {queryRef, onRefresh, pending, teamRef, pickers, onPickSlot, onCancelPending} = props
  const data = usePreloadedQueryOnceLoaded<NewActivityCalendarQuery>(query, queryRef)
  const [lastViewer, setLastViewer] = useState(data?.viewer ?? null)
  if (data && data.viewer !== lastViewer) setLastViewer(data.viewer)
  return (
    <MeetingCalendarView
      viewerRef={data?.viewer ?? lastViewer}
      now={dayjs()}
      initialDate={pending?.start ?? null}
      proposal={
        pending && teamRef
          ? {
              type: pending.type,
              start: pending.start,
              onCancel: onCancelPending,
              panel: (
                <NewMeetingPopover
                  pending={pending}
                  teamRef={teamRef}
                  pickers={pickers}
                  onRecurrenceChange={props.onRecurrenceChange}
                  onCancel={onCancelPending}
                  onScheduled={() => {
                    onCancelPending()
                    onRefresh()
                  }}
                />
              )
            }
          : null
      }
      onPickSlot={onPickSlot}
      leading={<h2 className='m-0 mr-2 font-semibold text-lg'>Schedule</h2>}
      trailing={
        <button
          type='button'
          aria-label='Close the calendar'
          onClick={props.onClose}
          className='flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-fg-secondary hover:bg-surface-hover'
        >
          <Close className='text-[20px]' />
        </button>
      }
    />
  )
}

export default NewActivityCalendar
