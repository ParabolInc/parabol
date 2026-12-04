import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TeamArchivedPane_notification$key} from '../../../__generated__/TeamArchivedPane_notification.graphql'
import type {TeamArchivedPane_viewer$key} from '../../../__generated__/TeamArchivedPane_viewer.graphql'
import BaseTag from '../../../components/Tag/BaseTag'
import TeamAvatar from '../../../components/TeamAvatar/TeamAvatar'
import {cn} from '../../../ui/cn'
import Info from '../../../ui/icons/Info'
import getPastActivitiesLabel from './getPastActivitiesLabel'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPaneNote from './NotificationPaneNote'
import NotificationPaneSection from './NotificationPaneSection'
import paneObjectCardClassName from './paneObjectCardClassName'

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
        <div className={cn('flex items-center gap-4 p-4', paneObjectCardClassName)}>
          <div aria-hidden>
            <TeamAvatar
              className='mr-0 h-10 w-10 rounded-md text-base'
              teamId={team.id}
              teamName={team.name}
            />
          </div>
          <div className='wrap-break-word min-w-0'>
            <div className='flex items-center font-semibold text-base text-fg-primary leading-[22px]'>
              <span className='min-w-0'>{team.name}</span>
              <BaseTag className='bg-surface-well text-fg-primary'>Archived</BaseTag>
            </div>
            <div className='mt-0.5 text-[13px] text-fg-secondary leading-[18px]'>
              {getPastActivitiesLabel(completedMeetingsCount, organizationName)}
            </div>
          </div>
        </div>
      </NotificationPaneSection>
      <NotificationPaneNote icon={Info} className='mt-6'>
        No one can start activities on {team.name} now.
      </NotificationPaneNote>
    </NotificationGenericPane>
  )
}

export default TeamArchivedPane
