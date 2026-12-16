import {useLocation, useNavigate, useRouter} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import dayjs from 'dayjs'
import {useRef, useState} from 'react'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {MeetingCalendar_viewer$key} from '../../__generated__/MeetingCalendar_viewer.graphql'
import {EditMeetingSeriesModal} from '../../components/EditMeetingSeriesModal'
import useLocalStorageState from '../../hooks/useLocalStorageState'
import type {BusyTime} from './calendarBusyTime'
import MeetingCalendarAside from './MeetingCalendarAside'
import MeetingCalendarBusyRoot from './MeetingCalendarBusyRoot'
import MeetingCalendarContext from './MeetingCalendarContext'
import MeetingCalendarGrid from './MeetingCalendarGrid'
import MeetingCalendarToolbar from './MeetingCalendarToolbar'
import {formatCalendarRange, getCalendarDays, getFortnightOffset} from './meetingCalendarDays'
import {getCalendarEvents} from './meetingCalendarEvents'
import PendingMeetingPanel from './PendingMeetingPanel'
import {getTeamTemplates, resolveProposalStart} from './resolvePendingMeeting'
import useCalendarProposal from './useCalendarProposal'
import useProposalPickers from './useProposalPickers'
import useSeriesDrag from './useSeriesDrag'

graphql`
  fragment MeetingCalendar_series on MeetingSeries {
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

interface Props {
  viewerRef: MeetingCalendar_viewer$key | null
  proposedTemplate:
    | {
        readonly id: string
        readonly name: string
        readonly type: MeetingTypeEnum
      }
    | null
    | undefined
}

const MeetingCalendar = ({viewerRef, proposedTemplate}: Props) => {
  const viewer = useFragment(
    graphql`
      fragment MeetingCalendar_viewer on User {
        id
        preferredTeamId
        favoriteTemplates {
          id
          name
          type
        }
        teams {
          id
          name
          lastMeetingType
          organization {
            id
            name
            isBillingLeader
          }
          retroSettings: meetingSettings(meetingType: retrospective) {
            ... on RetrospectiveMeetingSettings {
              selectedTemplate {
                id
                name
              }
            }
          }
          pokerSettings: meetingSettings(meetingType: poker) {
            ... on PokerMeetingSettings {
              selectedTemplate {
                id
                name
              }
            }
          }
          teamPromptSettings: meetingSettings(meetingType: teamPrompt) {
            ... on TeamPromptMeetingSettings {
              selectedTemplate {
                id
                name
              }
            }
          }
          activeMeetingSeries {
            ...MeetingCalendar_series @relay(mask: false)
            ...EditMeetingSeriesModal_series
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
                cloudProvider {
                  id
                }
              }
            }
          }
          ...MeetingCalendarAside_teams
          ...PendingMeetingPanel_team
        }
      }
    `,
    viewerRef
  )
  const navigate = useNavigate()
  const router = useRouter()
  // opened from New Activity, Back returns to what it showed rather than a fresh page
  const isFromNewActivity = useLocation({select: ({state}) => !!state.fromNewActivity})
  const now = dayjs()
  const teams = viewer?.teams ?? []
  const favoriteTemplates = viewer?.favoriteTemplates ?? []
  const knownTemplates = [...favoriteTemplates, ...teams.flatMap(getTeamTemplates)]
  const calendarProposal = useCalendarProposal(
    teams,
    viewer?.preferredTeamId,
    proposedTemplate,
    now,
    knownTemplates
  )
  const {proposal, pending, propose, startProposal, cancelProposal, librarySearch} =
    calendarProposal
  const [fortnightOffset, setFortnightOffset] = useState(() =>
    proposal ? getFortnightOffset(resolveProposalStart(proposal.start, now), now) : 0
  )
  const [hiddenTeamIds, setHiddenTeamIds] = useState<ReadonlySet<string>>(new Set())
  const [editingSeriesId, setEditingSeriesId] = useState<string | null>(null)
  const [isBusyShown, setIsBusyShown] = useLocalStorageState('meetingCalendarBusyShown', true)
  const lastDismissalRef = useRef(Number.NEGATIVE_INFINITY)
  const {move, startDrag, isDragClick, cancelMove} = useSeriesDrag(now)
  const {pickSlot, pickers} = useProposalPickers({
    teams,
    favoriteTemplates,
    preferredTeamId: viewer?.preferredTeamId,
    hiddenTeamIds,
    proposal,
    pending,
    librarySearch,
    propose,
    startProposal
  })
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
  const pendingTeam = pending && teams.find(({id}) => id === pending.teamId)
  const editingSeries = teams
    .flatMap(({activeMeetingSeries}) => activeMeetingSeries)
    .find(({id}) => id === editingSeriesId)
  const proposalStart = proposal && resolveProposalStart(proposal.start, now)
  const renderGrid = (busyTimes: readonly BusyTime[]) => (
    <MeetingCalendarGrid
      days={days}
      events={events}
      busyTimes={busyTimes}
      now={now}
      maxAllDayLanes={2}
      proposal={
        proposal && proposalStart
          ? {
              type: proposal.type,
              start: proposalStart,
              onCancel: cancelProposal,
              panel:
                pending && pendingTeam ? (
                  <PendingMeetingPanel
                    pending={pending}
                    teamRef={pendingTeam}
                    pickers={pickers}
                    onRepeatChange={(repeat) => propose({repeat})}
                    onCancel={cancelProposal}
                    onScheduled={cancelProposal}
                  />
                ) : (
                  <p className='m-0 p-4 text-fg-secondary text-sm'>Loading…</p>
                )
            }
          : null
      }
      onPickSlot={pickSlot}
      move={move}
      onCloseMove={cancelMove}
    />
  )
  const busyTeam = teams.find(({viewerTeamMember}) => viewerTeamMember?.integrations.gcal?.auth)
  return (
    <MeetingCalendarContext.Provider
      value={{
        isProposing: !!proposal,
        onEditSeries: setEditingSeriesId,
        lastDismissalRef,
        startSeriesDrag: startDrag,
        isDragClick,
        movingKey: move?.event.key ?? null
      }}
    >
      <div className='flex h-dvh flex-col bg-surface-card text-fg-primary'>
        <MeetingCalendarToolbar
          range={formatCalendarRange(days)}
          onBack={() =>
            isFromNewActivity
              ? router.history.back()
              : navigate({href: `/new-activity${librarySearch}`})
          }
          onPrevious={() => setFortnightOffset(fortnightOffset - 1)}
          onNext={() => setFortnightOffset(fortnightOffset + 1)}
          onToday={fortnightOffset === 0 ? undefined : () => setFortnightOffset(0)}
        />
        <div className='flex min-h-0 flex-1'>
          <MeetingCalendarAside
            teamsRef={teams}
            visibleTeams={visibleTeams}
            hiddenTeamIds={hiddenTeamIds}
            onHiddenTeamIdsChange={setHiddenTeamIds}
            isBusyShown={isBusyShown}
            onBusyShownChange={setIsBusyShown}
          />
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
        <EditMeetingSeriesModal
          isOpen={!!editingSeries}
          onClose={() => setEditingSeriesId(null)}
          seriesRef={editingSeries ?? null}
        />
      </div>
    </MeetingCalendarContext.Provider>
  )
}

export default MeetingCalendar
