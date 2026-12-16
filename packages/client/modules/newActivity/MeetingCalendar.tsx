import graphql from 'babel-plugin-relay/macro'
import dayjs from 'dayjs'
import {useFragment} from 'react-relay'
import type {MeetingCalendar_viewer$key} from '../../__generated__/MeetingCalendar_viewer.graphql'
import MeetingCalendarGrid from './MeetingCalendarGrid'
import MeetingCalendarSeriesList from './MeetingCalendarSeriesList'
import MeetingCalendarTeams from './MeetingCalendarTeams'
import MeetingCalendarToolbar from './MeetingCalendarToolbar'
import {formatCalendarRange, getCalendarDays} from './meetingCalendarDays'
import {getCalendarEvents} from './meetingCalendarEvents'
import PendingMeetingPanel from './PendingMeetingPanel'
import type {PendingMeeting} from './pendingMeeting'

export interface MeetingCalendarView {
  fortnightOffset: number
  onFortnightOffsetChange: (fortnightOffset: number) => void
  hiddenTeamIds: ReadonlySet<string>
  onToggleTeam: (teamId: string) => void
}

interface Props {
  viewerRef: MeetingCalendar_viewer$key | null
  view: MeetingCalendarView
  pending: PendingMeeting | null
  onPendingChange: (pending: PendingMeeting | null) => void
  onScheduled: () => void
  onClose: () => void
}

graphql`
  fragment MeetingCalendar_series on MeetingSeries {
    id
    title
    meetingType
    recurrenceRule
    duration
  }
`

// Every meeting the viewer's teams have coming up, two working weeks at a time. It draws its
// grid at once and fills in when the teams arrive
const MeetingCalendar = (props: Props) => {
  const {viewerRef, view, pending, onPendingChange, onScheduled, onClose} = props
  const viewer = useFragment(
    graphql`
      fragment MeetingCalendar_viewer on User {
        teams {
          id
          name
          organization {
            id
            name
          }
          activeMeetingSeries {
            ...MeetingCalendar_series @relay(mask: false)
          }
          activeMeetings {
            id
            name
            meetingType
            createdAt
            scheduledEndTime
          }
          ...PendingMeetingPanel_team
        }
      }
    `,
    viewerRef
  )
  const {fortnightOffset, onFortnightOffsetChange, hiddenTeamIds, onToggleTeam} = view
  const teams = viewer?.teams ?? []
  const now = dayjs()
  const days = getCalendarDays(fortnightOffset, now)
  const visibleTeams = teams.filter(({id}) => !hiddenTeamIds.has(id))
  const firstDay = days[0]?.startOf('day') ?? now
  const lastDay = days[days.length - 1]?.endOf('day') ?? now
  const events = getCalendarEvents(visibleTeams, firstDay, lastDay, now)
  const pendingTeam = pending && teams.find(({id}) => id === pending.teamId)
  return (
    <div className='flex h-dvh flex-col bg-surface-card text-fg-primary'>
      <MeetingCalendarToolbar
        range={formatCalendarRange(days)}
        onBack={onClose}
        onPrevious={() => onFortnightOffsetChange(fortnightOffset - 1)}
        onNext={() => onFortnightOffsetChange(fortnightOffset + 1)}
        onToday={fortnightOffset === 0 ? undefined : () => onFortnightOffsetChange(0)}
      />
      <div className='flex min-h-0 flex-1'>
        <aside className='flex w-72 shrink-0 flex-col gap-6 overflow-y-auto border-hairline border-r p-4'>
          {pending && pendingTeam && (
            <PendingMeetingPanel
              pending={pending}
              teamRef={pendingTeam}
              onCancel={() => onPendingChange(null)}
              onScheduled={onScheduled}
            />
          )}
          <MeetingCalendarTeams
            teams={teams}
            hiddenTeamIds={hiddenTeamIds}
            onToggleTeam={onToggleTeam}
          />
          <MeetingCalendarSeriesList teams={visibleTeams} />
        </aside>
        <main className='min-w-0 flex-1 overflow-auto'>
          <MeetingCalendarGrid
            days={days}
            events={events}
            now={now}
            pending={pending}
            onPickSlot={pending ? (start) => onPendingChange({...pending, start}) : undefined}
          />
        </main>
      </div>
    </div>
  )
}

export default MeetingCalendar
