import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {EditRecurrenceDialog_series$key} from '../__generated__/EditRecurrenceDialog_series.graphql'
import useIsNewActivityEnabled from '../hooks/useIsNewActivityEnabled'
import SeriesCalendarDialog from '../modules/newActivity/SeriesCalendarDialog'
import {EditMeetingSeriesModal} from './EditMeetingSeriesModal'

interface Props {
  seriesRef: EditRecurrenceDialog_series$key
  isOpen: boolean
  onClose: () => void
}

// where New Activity is on, a series' recurrence is changed in the calendar, beside every other meeting
const EditRecurrenceDialog = ({seriesRef, isOpen, onClose}: Props) => {
  const series = useFragment(
    graphql`
      fragment EditRecurrenceDialog_series on MeetingSeries {
        id
        ...EditMeetingSeriesModal_series
      }
    `,
    seriesRef
  )
  const isNewActivityEnabled = useIsNewActivityEnabled(null)
  return isNewActivityEnabled ? (
    <SeriesCalendarDialog seriesId={series.id} isOpen={isOpen} onClose={onClose} />
  ) : (
    <EditMeetingSeriesModal seriesRef={series} isOpen={isOpen} onClose={onClose} />
  )
}

export default EditRecurrenceDialog
