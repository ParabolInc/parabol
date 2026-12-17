import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {MeetingSeriesPopover_series$key} from '../../__generated__/MeetingSeriesPopover_series.graphql'
import type {MeetingSeriesPopover_team$key} from '../../__generated__/MeetingSeriesPopover_team.graphql'
import StyledError from '../../components/StyledError'
import useRenameMeetingSeriesMutation from '../../mutations/useRenameMeetingSeriesMutation'
import useUpdateMeetingSeriesMutation from '../../mutations/useUpdateMeetingSeriesMutation'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {Close, Lock} from '../../ui/icons'
import type {SeriesAction} from './MeetingCalendarSeriesActions'
import type {CalendarEvent} from './meetingCalendarEvents'
import {CALENDAR_ROW_LEADING} from './meetingCalendarLayout'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import SeriesPeopleRow from './SeriesPeopleRow'
import SeriesRepeatEditor from './SeriesRepeatEditor'
import SeriesTitleField from './SeriesTitleField'
import getSeriesCadence from './seriesCadence'
import {
  readSeriesRecurrence,
  type SeriesRecurrence,
  writeSeriesRecurrence
} from './seriesRecurrence'
import useStartSeriesNow from './useStartSeriesNow'

interface Props {
  event: CalendarEvent
  seriesRef: MeetingSeriesPopover_series$key
  teamRef: MeetingSeriesPopover_team$key
  onAction: (action: SeriesAction) => void
  onClose: () => void
}

// a retro or standup series builds each meeting from its own template; Team Health from its last
const SERIES_TEMPLATE_TYPES: readonly string[] = ['retrospective', 'teamPrompt']

const rowLabelClassName = cn('text-fg-muted text-xs', CALENDAR_ROW_LEADING)

const MeetingSeriesPopover = ({event, seriesRef, teamRef, onAction, onClose}: Props) => {
  const series = useFragment(
    graphql`
      fragment MeetingSeriesPopover_series on MeetingSeries {
        id
        title
        meetingType
        recurrenceRule
        template {
          name
        }
        activeMeetings {
          id
        }
      }
    `,
    seriesRef
  )
  const team = useFragment(
    graphql`
      fragment MeetingSeriesPopover_team on Team {
        id
        name
        ...SeriesPeopleRow_team
      }
    `,
    teamRef
  )
  const [updateSeries] = useUpdateMeetingSeriesMutation()
  const [renameSeries] = useRenameMeetingSeriesMutation()
  const [startSeriesNow, isStarting] = useStartSeriesNow()
  const [error, setError] = useState('')
  const [savingRecurrence, setSavingRecurrence] = useState<SeriesRecurrence | null>(null)
  const {canAdmin = false, ownerName = null, orgName = ''} = event.series ?? {}
  const recurrence = savingRecurrence ?? readSeriesRecurrence(series.recurrenceRule)
  const {name: typeName, solid} = MEETING_TYPE_INFO[series.meetingType]
  const settle = (onSettled?: () => void) => ({
    onCompleted: (_response: unknown, errors: readonly {message: string}[] | null | undefined) => {
      onSettled?.()
      if (errors?.[0]) setError(errors[0].message)
    },
    onError: (mutationError: Error) => {
      onSettled?.()
      setError(mutationError.message)
    }
  })
  const rename = (name: string) => {
    setError('')
    renameSeries({variables: {meetingSeriesId: series.id, name}, ...settle()})
  }
  const saveRecurrence = (nextRecurrence: SeriesRecurrence) => {
    setError('')
    setSavingRecurrence(nextRecurrence)
    updateSeries({
      variables: {meetingSeriesId: series.id, rrule: writeSeriesRecurrence(nextRecurrence)},
      ...settle(() => setSavingRecurrence(null))
    })
  }
  const hasTemplate = SERIES_TEMPLATE_TYPES.includes(series.meetingType) && !!series.template
  return (
    <div className='flex w-90 max-w-full flex-col gap-3 p-4'>
      <div className='flex items-start gap-3'>
        <span className={cn('mt-1.5 size-3.5 shrink-0 rounded-sm', solid)} />
        <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
          <SeriesTitleField title={series.title} canRename={canAdmin} onRename={rename} />
          <span className='text-fg-secondary text-sm'>
            {typeName} for {team.name}
          </span>
        </div>
        <button
          type='button'
          aria-label='Close'
          onClick={onClose}
          className='-mt-1 -mr-1 flex pointer-coarse:size-11 size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-fg-secondary hover:bg-surface-hover'
        >
          <Close className='text-lg' />
        </button>
      </div>
      {!canAdmin && (
        <p className='m-0 flex items-start gap-2 rounded-md bg-surface-well px-3 py-2 text-fg-secondary text-sm'>
          <Lock className='mt-0.5 size-4 shrink-0' />
          {ownerName
            ? `Only ${ownerName} or an admin or billing leader of ${orgName} can change when this repeats.`
            : `Only an admin or billing leader of ${orgName} can change when this repeats.`}
        </p>
      )}
      <div className='grid grid-cols-[64px_minmax(0,1fr)] gap-x-3 border-hairline border-t pt-2 text-sm'>
        <span className={rowLabelClassName}>When</span>
        <span className={CALENDAR_ROW_LEADING}>
          {event.start.format('ddd, MMM D')} · {event.start.format('h:mm')} –{' '}
          {event.end.format('h:mm A')}
        </span>
        <span className={rowLabelClassName}>Repeats</span>
        {canAdmin && recurrence ? (
          <SeriesRepeatEditor recurrence={recurrence} onCommit={saveRecurrence} />
        ) : (
          <span className={CALENDAR_ROW_LEADING}>{getSeriesCadence(series.recurrenceRule)}</span>
        )}
        {hasTemplate && <span className={rowLabelClassName}>Template</span>}
        {hasTemplate && <span className={CALENDAR_ROW_LEADING}>{series.template?.name}</span>}
        <span className={rowLabelClassName}>People</span>
        <span className='py-0.5'>
          <SeriesPeopleRow
            teamRef={team}
            onInvite={() => onAction({kind: 'invite', teamId: team.id})}
          />
        </span>
      </div>
      {error && <StyledError>{error}</StyledError>}
      {canAdmin && (
        <div className='flex items-center justify-between gap-2 border-hairline border-t pt-3'>
          <Button
            variant='flat'
            size='sm'
            onClick={() => onAction({kind: 'cancel', seriesId: series.id})}
            className='px-0 text-fg-secondary'
          >
            Cancel series
          </Button>
          <Button
            variant='outline'
            size='md'
            disabled={isStarting}
            onClick={() =>
              series.activeMeetings.length > 0
                ? onAction({kind: 'startNow', seriesId: series.id})
                : startSeriesNow(series.id, onClose)
            }
          >
            Start now
          </Button>
        </div>
      )}
    </div>
  )
}

export default MeetingSeriesPopover
