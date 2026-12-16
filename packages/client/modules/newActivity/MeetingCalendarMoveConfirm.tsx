import type {Dayjs} from 'dayjs'
import {useState} from 'react'
import StyledError from '../../components/StyledError'
import useUpdateMeetingSeriesMutation from '../../mutations/useUpdateMeetingSeriesMutation'
import {Button} from '../../ui/Button/Button'
import {formatSlot} from './meetingCalendarDays'
import type {CalendarEvent} from './meetingCalendarEvents'
import moveSeriesRule from './moveSeriesRule'
import getSeriesCadence from './seriesCadence'

interface Props {
  event: CalendarEvent
  start: Dayjs
  onClose: () => void
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

const MeetingCalendarMoveConfirm = ({event, start, onClose}: Props) => {
  const [updateSeries, isMoving] = useUpdateMeetingSeriesMutation()
  const [error, setError] = useState('')
  const {series, title, teamName} = event
  const nextRule = series && moveSeriesRule(series.recurrenceRule, event.start, start)
  if (!series || !nextRule) return null
  const moveSeries = () => {
    setError('')
    updateSeries({
      variables: {meetingSeriesId: series.id, rrule: nextRule},
      onCompleted: (_response, errors) => {
        const [firstError] = errors ?? []
        if (firstError) setError(firstError.message)
        else onClose()
      },
      onError: (mutationError) => setError(mutationError.message)
    })
  }
  return (
    <div className='flex w-80 flex-col gap-3 p-4'>
      <span className='font-semibold text-base'>Move {title}?</span>
      <p className='m-0 text-sm'>
        {formatSlot(event.start)} moves to{' '}
        <span className='font-semibold'>{formatSlot(start)}</span>.
      </p>
      <p className='m-0 text-fg-secondary text-sm'>
        From then on it’s {lowerFirst(getSeriesCadence(nextRule))},{' '}
        {series.isGrouped ? 'on every team it was scheduled for.' : `for everyone on ${teamName}.`}
      </p>
      {error && <StyledError>{error}</StyledError>}
      <div className='flex justify-end gap-2'>
        <Button variant='outline' size='md' onClick={onClose}>
          Cancel
        </Button>
        <Button variant='primary' size='md' onClick={moveSeries} disabled={isMoving}>
          Move series
        </Button>
      </div>
    </div>
  )
}

export default MeetingCalendarMoveConfirm
