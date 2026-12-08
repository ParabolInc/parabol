import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PastMeetingPaneBody_meeting$key} from '../../../__generated__/PastMeetingPaneBody_meeting.graphql'
import type {PastMeetingPaneBody_timelineEvent$key} from '../../../__generated__/PastMeetingPaneBody_timelineEvent.graphql'
import TimelineHistoryLockedCard from '../../../components/TimelineHistoryLockedCard'
import useFocusRescue from '../../../hooks/useFocusRescue'
import {Archive} from '../../../ui/icons'
import NotificationPaneNote from '../pane/NotificationPaneNote'
import NotificationResolvedLine from '../pane/NotificationResolvedLine'
import getPastMeetingPaneState from './getPastMeetingPaneState'
import PastMeetingActions from './PastMeetingActions'
import PastMeetingPaneHeader from './PastMeetingPaneHeader'
import PastMeetingRecap from './PastMeetingRecap'
import PastMeetingSummarySection from './PastMeetingSummarySection'

interface Props {
  timelineEvent: PastMeetingPaneBody_timelineEvent$key
}

const PastMeetingPaneBody = ({timelineEvent: timelineEventRef}: Props) => {
  const timelineEvent = useFragment(
    graphql`
      fragment PastMeetingPaneBody_timelineEvent on TimelineEvent {
        id
        createdAt
        isActive
        eventTeam: team {
          id
          name
          isArchived
        }
        organization {
          id
          viewerOrganizationUser {
            id
          }
          ...TimelineHistoryLockedCard_organization
        }
        ...PastMeetingRecap_timelineEvent
        ... on TimelineEventCompletedRetroMeeting {
          meeting {
            ...PastMeetingPaneBody_meeting
          }
        }
        ... on TimelineEventCompletedActionMeeting {
          meeting {
            ...PastMeetingPaneBody_meeting
          }
        }
        ... on TimelineEventTeamPromptComplete {
          meeting {
            ...PastMeetingPaneBody_meeting
          }
        }
        ... on TimelineEventPokerComplete {
          meeting {
            ...PastMeetingPaneBody_meeting
          }
        }
        ... on TimelineEventTeamHealthComplete {
          meeting {
            ...PastMeetingPaneBody_meeting
          }
        }
      }
    `,
    timelineEventRef
  )
  const meeting = useFragment<PastMeetingPaneBody_meeting$key>(
    graphql`
      fragment PastMeetingPaneBody_meeting on NewMeeting {
        id
        name
        meetingType
        endedAt
        locked
        summaryPageId
        meetingMembers {
          id
        }
        summaryPage {
          createdAt
          ...NotificationPagePreviewSection_page
        }
      }
    `,
    timelineEvent.meeting ?? null
  )
  const {id: timelineEventId, createdAt, isActive, eventTeam, organization} = timelineEvent
  const state = getPastMeetingPaneState({
    isActive,
    isTeamArchived: !!eventTeam?.isArchived,
    locked: !!meeting?.locked,
    canUpgrade: !!organization?.viewerOrganizationUser
  })
  const resolvedLineRef = useFocusRescue<HTMLDivElement>(state.showsActions)
  const headingRef = useFocusRescue<HTMLHeadingElement>(state.showsActions)
  if (!meeting) return null
  const {id: meetingId, name, meetingType, endedAt, summaryPageId, summaryPage} = meeting
  const teamName = eventTeam?.name ?? ''
  return (
    <>
      {state.showsResolvedLine && (
        <NotificationResolvedLine label={`Archived for ${teamName}`} lineRef={resolvedLineRef} />
      )}
      <PastMeetingPaneHeader
        meetingType={meetingType}
        meetingName={name}
        teamName={teamName}
        endedAt={endedAt ?? null}
        memberCount={meeting.meetingMembers.length}
        eventCreatedAt={createdAt}
        headingRef={headingRef}
      />
      {state.note === 'teamArchived' && (
        <NotificationPaneNote icon={Archive} className='mt-4'>
          {teamName} was archived, so its meetings and summary can’t be opened here.
        </NotificationPaneNote>
      )}
      {state.showsActions && (
        <PastMeetingActions
          meetingId={meetingId}
          meetingType={meetingType}
          summaryPageId={summaryPageId ?? null}
          teamName={teamName}
          timelineEventId={timelineEventId}
        />
      )}
      {state.showsLockedCard && (
        <div className='mt-8'>
          <TimelineHistoryLockedCard organizationRef={organization ?? null} />
        </div>
      )}
      {state.showsRecap && <PastMeetingRecap timelineEvent={timelineEvent} />}
      {state.showsSummary && summaryPage && (
        <PastMeetingSummarySection
          summaryPage={summaryPage}
          createdAt={summaryPage.createdAt}
          timelineEventId={timelineEventId}
        />
      )}
    </>
  )
}

export default PastMeetingPaneBody
