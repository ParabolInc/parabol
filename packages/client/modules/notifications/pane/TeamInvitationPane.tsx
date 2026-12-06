import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TeamInvitationPane_notification$key} from '../../../__generated__/TeamInvitationPane_notification.graphql'
import type {TeamInvitationPane_viewer$key} from '../../../__generated__/TeamInvitationPane_viewer.graphql'
import useFocusRescue from '../../../hooks/useFocusRescue'
import useIsActivitiesEnabled from '../../../hooks/useIsActivitiesEnabled'
import useRefreshInterval from '../../../hooks/useRefreshInterval'
import {MIN} from '../../../utils/date/relativeDate'
import getMeetingsNavLabel from '../../activities/getMeetingsNavLabel'
import getTeamInvitationCardLine from '../getTeamInvitationCardLine'
import getTeamInvitationState from '../getTeamInvitationState'
import GoToTeamLink from './GoToTeamLink'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPaneSection from './NotificationPaneSection'
import NotificationTeamCard from './NotificationTeamCard'
import TeamInvitationNote from './TeamInvitationNote'

interface Props {
  notification: TeamInvitationPane_notification$key
  viewer: TeamInvitationPane_viewer$key
}

const TeamInvitationPane = ({notification: notificationRef, viewer: viewerRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment TeamInvitationPane_notification on NotificationTeamInvitation {
        team {
          id
          name
          orgId
          isViewerOnTeam
        }
        invitation {
          id
          expiresAt
          acceptedAt
          inviter {
            preferredName
            email
          }
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const viewer = useFragment(
    graphql`
      fragment TeamInvitationPane_viewer on User {
        organizations {
          id
          name
        }
        ...useIsActivitiesEnabled_viewer
      }
    `,
    viewerRef
  )
  useRefreshInterval(MIN)
  const isActivitiesEnabled = useIsActivitiesEnabled(viewer)
  const {team, invitation} = notification
  const {expiresAt, acceptedAt, inviter} = invitation
  const now = Date.now()
  const invitationState = getTeamInvitationState(
    {isViewerOnTeam: team.isViewerOnTeam, acceptedAt, expiresAt},
    now
  )
  const resolvedLineRef = useFocusRescue<HTMLDivElement>(invitationState === 'open')
  const organizationName = viewer.organizations.find(({id}) => id === team.orgId)?.name ?? null
  return (
    <NotificationGenericPane
      notification={notification}
      place={organizationName}
      secondaryAction={
        invitationState === 'joined' ? <GoToTeamLink teamId={team.id} teamName={team.name} /> : null
      }
      resolvedLineRef={resolvedLineRef}
    >
      <NotificationPaneSection label='Team'>
        <NotificationTeamCard
          teamId={team.id}
          teamName={team.name}
          meta={getTeamInvitationCardLine(invitationState, invitation, now)}
        />
      </NotificationPaneSection>
      <TeamInvitationNote
        state={invitationState}
        teamName={team.name}
        inviterName={inviter.preferredName}
        inviterEmail={inviter.email}
        navLabel={getMeetingsNavLabel(isActivitiesEnabled)}
      />
    </NotificationGenericPane>
  )
}

export default TeamInvitationPane
