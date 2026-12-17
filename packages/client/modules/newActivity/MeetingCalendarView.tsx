import graphql from 'babel-plugin-relay/macro'
import type {Dayjs} from 'dayjs'
import {type ReactNode, useRef, useState} from 'react'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {MeetingCalendarView_viewer$key} from '../../__generated__/MeetingCalendarView_viewer.graphql'
import useLocalStorageState from '../../hooks/useLocalStorageState'
import type {BusyTime} from './calendarBusyTime'
import MeetingCalendarBusyRoot from './MeetingCalendarBusyRoot'
import MeetingCalendarContext from './MeetingCalendarContext'
import MeetingCalendarFilters from './MeetingCalendarFilters'
import MeetingCalendarGrid from './MeetingCalendarGrid'
import MeetingCalendarSeriesActions, {type SeriesAction} from './MeetingCalendarSeriesActions'
import MeetingCalendarToolbar from './MeetingCalendarToolbar'
import {formatCalendarRange, getCalendarDays, getFortnightOffset} from './meetingCalendarDays'
import {getCalendarEvents} from './meetingCalendarEvents'
import useSeriesDrag from './useSeriesDrag'

graphql`
  fragment MeetingCalendarView_series on MeetingSeries {
    id
    title
    meetingType
    recurrenceRule
    duration
    ownerUserId
    owner {
      id
      preferredName
    }
    groupId
    cancelledAt
  }
`

export interface CalendarProposalBlock {
  type: MeetingTypeEnum
  start: Dayjs
  panel: ReactNode
  onCancel: () => void
}

interface Props {
  viewerRef: MeetingCalendarView_viewer$key | null
  now: Dayjs
  // the fortnight it opens on is the one holding this date
  initialDate: Dayjs | null
  proposal: CalendarProposalBlock | null
  // empty hours start nothing where this is left out
  onPickSlot: ((start: Dayjs) => void) | undefined
  leading: ReactNode
  trailing?: ReactNode
}

// Every meeting of the viewer's teams, two working weeks at a time. Whoever hosts it decides what
// a click on an empty hour does and passes in the meeting being placed
const MeetingCalendarView = (props: Props) => {
  const {viewerRef, now, initialDate, proposal, onPickSlot, leading, trailing} = props
  const viewer = useFragment(
    graphql`
      fragment MeetingCalendarView_viewer on User {
        id
        teams {
          id
          name
          organization {
            id
            name
            isBillingLeader
          }
          activeMeetingSeries {
            ...MeetingCalendarView_series @relay(mask: false)
            ...MeetingSeriesPopover_series
          }
          activeMeetings {
            id
            name
            meetingType
            createdAt
            scheduledEndTime
          }
          viewerTeamMember {
            integrations {
              gcal {
                auth {
                  id
                }
              }
            }
          }
          ...MeetingCalendarFilters_teams
          ...MeetingSeriesPopover_team
          ...MeetingCalendarSeriesActions_teams
        }
      }
    `,
    viewerRef
  )
  const teams = viewer?.teams ?? []
  const [fortnightOffset, setFortnightOffset] = useState(() =>
    initialDate ? getFortnightOffset(initialDate, now) : 0
  )
  // a meeting being placed that moves, as to the next day it meets, takes the calendar with it
  const proposalStartValue = proposal?.start.valueOf() ?? null
  const [shownProposalStart, setShownProposalStart] = useState(proposalStartValue)
  if (proposalStartValue !== shownProposalStart) {
    setShownProposalStart(proposalStartValue)
    if (proposal) setFortnightOffset(getFortnightOffset(proposal.start, now))
  }
  const [hiddenTeamIds, setHiddenTeamIds] = useState<ReadonlySet<string>>(new Set())
  const [seriesAction, setSeriesAction] = useState<SeriesAction | null>(null)
  const [isBusyShown, setIsBusyShown] = useLocalStorageState('meetingCalendarBusyShown', true)
  const lastDismissalRef = useRef(Number.NEGATIVE_INFINITY)
  const {move, startDrag, isDragClick, cancelMove} = useSeriesDrag(now)
  const days = getCalendarDays(fortnightOffset, now)
  const firstDay = days[0]!.startOf('day')
  const lastDay = days[days.length - 1]!.endOf('day')
  // a cancelled series stays in the store until the next load, so it's left out here
  const visibleTeams = teams
    .filter(({id}) => !hiddenTeamIds.has(id))
    .map((team) => ({
      ...team,
      activeMeetingSeries: team.activeMeetingSeries.filter(({cancelledAt}) => !cancelledAt)
    }))
  const events = getCalendarEvents(visibleTeams, firstDay, lastDay, now, viewer?.id ?? '')
  const getSeriesRefs = (seriesId: string) => {
    const team = teams.find(({activeMeetingSeries}) =>
      activeMeetingSeries.some(({id}) => id === seriesId)
    )
    const series = team?.activeMeetingSeries.find(({id}) => id === seriesId)
    return team && series ? {seriesRef: series, teamRef: team} : null
  }
  const renderGrid = (busyTimes: readonly BusyTime[]) => (
    <MeetingCalendarGrid
      days={days}
      events={events}
      busyTimes={busyTimes}
      now={now}
      maxAllDayLanes={2}
      proposal={proposal}
      onPickSlot={onPickSlot}
      move={move}
      onCloseMove={cancelMove}
    />
  )
  const busyTeam = teams.find(({viewerTeamMember}) => viewerTeamMember?.integrations.gcal?.auth)
  return (
    <MeetingCalendarContext.Provider
      value={{
        isProposing: !!proposal,
        getSeriesRefs,
        onSeriesAction: setSeriesAction,
        lastDismissalRef,
        startSeriesDrag: startDrag,
        isDragClick,
        movingKey: move?.event.key ?? null
      }}
    >
      <div className='flex min-h-0 flex-1 flex-col'>
        <MeetingCalendarToolbar
          leading={leading}
          range={formatCalendarRange(days)}
          onPrevious={() => setFortnightOffset(fortnightOffset - 1)}
          onNext={() => setFortnightOffset(fortnightOffset + 1)}
          onToday={fortnightOffset === 0 ? undefined : () => setFortnightOffset(0)}
          trailing={
            <>
              <MeetingCalendarFilters
                teamsRef={teams}
                hiddenTeamIds={hiddenTeamIds}
                onHiddenTeamIdsChange={setHiddenTeamIds}
                isBusyShown={isBusyShown}
                onBusyShownChange={setIsBusyShown}
              />
              {trailing}
            </>
          }
        />
        <div className='flex min-h-0 flex-1'>
          <main className='min-w-0 flex-1 overflow-auto'>
            {busyTeam && isBusyShown ? (
              <MeetingCalendarBusyRoot teamId={busyTeam.id} from={firstDay} to={lastDay}>
                {renderGrid}
              </MeetingCalendarBusyRoot>
            ) : (
              renderGrid([])
            )}
          </main>
        </div>
        <MeetingCalendarSeriesActions
          teamsRef={teams}
          action={seriesAction}
          onClose={() => setSeriesAction(null)}
        />
      </div>
    </MeetingCalendarContext.Provider>
  )
}

export default MeetingCalendarView
