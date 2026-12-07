import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TeamArchivedPane_notification$key} from '../../../__generated__/TeamArchivedPane_notification.graphql'
import type {TeamArchivedPane_viewer$key} from '../../../__generated__/TeamArchivedPane_viewer.graphql'
import BaseTag from '../../../components/Tag/BaseTag'
import Info from '../../../ui/icons/Info'
import getPastActivitiesLabel from './getPastActivitiesLabel'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPaneNote from './NotificationPaneNote'
import NotificationPaneSection from './NotificationPaneSection'
import NotificationTeamCard from './NotificationTeamCard'

interface Props {
  notification: TeamArchivedPane_notification$key
  viewer: TeamArchivedPane_viewer$key
}

const TeamArchivedPane = ({notification: notificationRef, viewer: viewerRef}: Props) => {
  const notification = useFragment(
    graphql`
      fragment TeamArchivedPane_notification on NotifyTeamArchived {
        completedMeetingsCount
        team {
          id
          name
          orgId
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const {organizations} = useFragment(
    graphql`
      fragment TeamArchivedPane_viewer on User {
        organizations {
          id
          name
        }
      }
    `,
    viewerRef
  )
  const {completedMeetingsCount, team} = notification
  const organizationName = organizations.find(({id}) => id === team.orgId)?.name ?? null
  return (
    <NotificationGenericPane notification={notification} place={null}>
      <NotificationPaneSection label='Team'>
        <NotificationTeamCard
          teamId={team.id}
          teamName={team.name}
          tag={<BaseTag className='bg-surface-well text-fg-primary'>Archived</BaseTag>}
          meta={getPastActivitiesLabel(completedMeetingsCount, organizationName)}
        />
      </NotificationPaneSection>
      <NotificationPaneNote icon={Info} className='mt-6'>
        No one can start activities on {team.name} now.
      </NotificationPaneNote>
    </NotificationGenericPane>
  )
}

export default TeamArchivedPane
