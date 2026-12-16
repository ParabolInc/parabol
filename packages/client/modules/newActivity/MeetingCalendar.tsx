import {useLocation, useNavigate, useRouter} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import dayjs from 'dayjs'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {MeetingCalendar_viewer$key} from '../../__generated__/MeetingCalendar_viewer.graphql'
import {Button} from '../../ui/Button/Button'
import {ArrowBack} from '../../ui/icons'
import MeetingCalendarView from './MeetingCalendarView'
import PendingMeetingPanel from './PendingMeetingPanel'
import {getTeamTemplates, resolveProposalStart} from './resolvePendingMeeting'
import useCalendarProposal from './useCalendarProposal'
import useProposalPickers from './useProposalPickers'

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
          viewerTeamMember {
            integrations {
              gcal {
                cloudProvider {
                  id
                }
              }
            }
          }
          ...PendingMeetingPanel_team
        }
        ...MeetingCalendarView_viewer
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
  const {pickSlot, pickers} = useProposalPickers({
    teams,
    favoriteTemplates,
    preferredTeamId: viewer?.preferredTeamId,
    hiddenTeamIds: new Set(),
    proposal,
    pending,
    librarySearch,
    propose,
    startProposal
  })
  const pendingTeam = pending && teams.find(({id}) => id === pending.teamId)
  const proposalStart = proposal && resolveProposalStart(proposal.start, now)
  return (
    <div className='flex h-dvh flex-col bg-surface-card text-fg-primary'>
      <MeetingCalendarView
        viewerRef={viewer ?? null}
        now={now}
        initialDate={proposalStart}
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
        leading={
          <>
            <Button
              variant='flat'
              size='md'
              onClick={() =>
                isFromNewActivity
                  ? router.history.back()
                  : navigate({href: `/new-activity${librarySearch}`})
              }
              aria-label='New Activity'
              className='shrink-0 gap-1.5 px-2 text-fg-secondary'
            >
              <ArrowBack className='text-[20px]' />
              <span className='hidden sm:inline'>New Activity</span>
            </Button>
            <h1 className='sr-only m-0 font-semibold text-lg sm:not-sr-only'>Calendar</h1>
            <span className='mx-2 hidden h-6 w-px bg-hairline sm:block' />
          </>
        }
      />
    </div>
  )
}

export default MeetingCalendar
