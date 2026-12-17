import graphql from 'babel-plugin-relay/macro'
import dayjs from 'dayjs'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {EditRecurrenceDialog_series$key} from '../__generated__/EditRecurrenceDialog_series.graphql'
import useIsNewActivityEnabled from '../hooks/useIsNewActivityEnabled'
import {hasShownOccurrence} from '../modules/newActivity/meetingCalendarEvents'
import SeriesCalendarDialog from '../modules/newActivity/SeriesCalendarDialog'
import {EditMeetingSeriesModal} from './EditMeetingSeriesModal'

interface Props {
  seriesRef: EditRecurrenceDialog_series$key
  isOpen: boolean
  onClose: () => void
}

// Where New Activity is on, a series' recurrence is changed in the calendar, beside every other
// meeting. A series the calendar can't show, as one meeting only on weekends, keeps the modal. The
// choice is made as it opens, so an edit to weekends doesn't swap the dialog mid-change
const EditRecurrenceDialog = ({seriesRef, isOpen, onClose}: Props) => {
  const series = useFragment(
    graphql`
      fragment EditRecurrenceDialog_series on MeetingSeries {
        id
        recurrenceRule
        groupSeries {
          id
        }
        ...EditMeetingSeriesModal_series
      }
    `,
    seriesRef
  )
  const isNewActivityEnabled = useIsNewActivityEnabled(null)
  const [wasOpen, setWasOpen] = useState(isOpen)
  const [isInCalendar, setIsInCalendar] = useState(false)
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    if (isOpen) {
      setIsInCalendar(isNewActivityEnabled && hasShownOccurrence(series.recurrenceRule, dayjs()))
    }
  }
  return isInCalendar ? (
    <SeriesCalendarDialog
      seriesIds={[series.id, ...series.groupSeries.map(({id}) => id)]}
      isOpen={isOpen}
      onClose={onClose}
    />
  ) : (
    <EditMeetingSeriesModal seriesRef={series} isOpen={isOpen} onClose={onClose} />
  )
}

export default EditRecurrenceDialog
