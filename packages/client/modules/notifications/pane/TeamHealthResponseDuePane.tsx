import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TeamHealthResponseDuePane_notification$key} from '../../../__generated__/TeamHealthResponseDuePane_notification.graphql'
import MeetingCard from '../../../components/MeetingCard'
import CurrentTeamHealthStreak from '../../../components/TeamHealth/CurrentTeamHealthStreak'
import getTeamHealthClosesAt from '../../../components/TeamHealth/getTeamHealthClosesAt'
import {getTeamHealthRespondents} from '../../../components/TeamHealth/getTeamHealthRespondents'
import TeamHealthProgress from '../../../components/TeamHealth/TeamHealthProgress'
import {MIN_RESPONDENTS_FOR_DETAILS} from '../../../shared/utils/teamHealthAnonymity'
import {Button} from '../../../ui/Button/Button'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import Lock from '../../../ui/icons/Lock'
import MeetingCardDetailsDrawer from './MeetingCardDetailsDrawer'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPaneNote from './NotificationPaneNote'
import NotificationPaneSection from './NotificationPaneSection'

interface Props {
  notification: TeamHealthResponseDuePane_notification$key
}

const TeamHealthResponseDuePane = ({notification: notificationRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment TeamHealthResponseDuePane_notification on NotifyTeamHealthResponseDue {
        meeting {
          id
          isViewerComplete
          endedAt
          scheduledEndTime
          currentStreak
          respondentCount
          respondentUserIds
          team {
            teamMembers {
              userId
              user {
                preferredName
                picture
              }
            }
          }
          meetingMembers {
            userId
            ... on TeamHealthMeetingMember {
              isSpectating
            }
          }
          ...MeetingCard_meeting
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const {meeting} = notification
  const {
    id: meetingId,
    isViewerComplete,
    endedAt,
    scheduledEndTime,
    currentStreak,
    respondentCount,
    respondentUserIds,
    team,
    meetingMembers
  } = meeting
  const respondents = getTeamHealthRespondents(team.teamMembers, meetingMembers)
  const votedCount = `${respondentCount} of ${respondents.length} voted`
  const [summaryLead, summaryDetail] = isViewerComplete
    ? ['Responded', votedCount]
    : endedAt
      ? ['Closed', votedCount]
      : [votedCount, `closes ${getTeamHealthClosesAt(scheduledEndTime)}`]
  const seeTeamHealthLink = isViewerComplete ? (
    <Button asChild variant='outline' size='md' className={focusOutlineClassName}>
      <Link to='/meet/$meetingId/$' params={{meetingId, _splat: 'result/1'}}>
        See Team Health
      </Link>
    </Button>
  ) : undefined
  return (
    <NotificationGenericPane
      notification={notification}
      place='Sent to people who haven’t finished'
      secondaryAction={seeTeamHealthLink}
    >
      <NotificationPaneSection label='Activity'>
        <MeetingCardDetailsDrawer
          card={<MeetingCard meeting={meeting} />}
          summary={
            <>
              <b className='font-semibold'>{summaryLead}</b>
              <span className='text-fg-secondary'> · {summaryDetail}</span>
            </>
          }
        >
          <TeamHealthProgress
            className='py-1'
            respondentCount={respondentCount}
            respondentUserIds={respondentUserIds}
            respondents={respondents}
          />
          <CurrentTeamHealthStreak streak={currentStreak} />
          <NotificationPaneNote icon={Lock}>
            Answers stay anonymous. People are named only once more than{' '}
            {MIN_RESPONDENTS_FOR_DETAILS - 1} have responded.
          </NotificationPaneNote>
        </MeetingCardDetailsDrawer>
      </NotificationPaneSection>
    </NotificationGenericPane>
  )
}

export default TeamHealthResponseDuePane
