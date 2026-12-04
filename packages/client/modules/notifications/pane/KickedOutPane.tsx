import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {KickedOutPane_notification$key} from '../../../__generated__/KickedOutPane_notification.graphql'
import type {KickedOutPane_viewer$key} from '../../../__generated__/KickedOutPane_viewer.graphql'
import {cn} from '../../../ui/cn'
import Info from '../../../ui/icons/Info'
import GoToMeetingsButton from '../GoToMeetingsButton'
import getBurstTeamNames from '../getBurstTeamNames'
import type {NotificationBurst} from '../groupNotificationBursts'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPaneNote from './NotificationPaneNote'
import NotificationPaneSection from './NotificationPaneSection'
import paneObjectCardClassName from './paneObjectCardClassName'

interface Props {
  notification: KickedOutPane_notification$key
  viewer: KickedOutPane_viewer$key
  burst: NotificationBurst | null
}

const KickedOutPane = ({notification: notificationRef, viewer: viewerRef, burst}: Props) => {
  const notification = useFragment(
    graphql`
      fragment KickedOutPane_notification on NotifyKickedOut {
        team {
          name
        }
        ...NotificationGenericPane_notification
      }
    `,
    notificationRef
  )
  const viewer = useFragment(
    graphql`
      fragment KickedOutPane_viewer on User {
        ...useIsActivitiesEnabled_viewer
      }
    `,
    viewerRef
  )
  const burstTeamNames = getBurstTeamNames(burst)
  return (
    <NotificationGenericPane
      notification={notification}
      place={null}
      secondaryAction={<GoToMeetingsButton viewerRef={viewer} />}
      burst={burst}
    >
      {burstTeamNames && (
        <NotificationPaneSection label='Teams'>
          <ul className={cn('m-0 list-none divide-y divide-hairline p-0', paneObjectCardClassName)}>
            {burstTeamNames.map((teamName, index) => (
              <li key={index} className='flex justify-between gap-4 px-4 py-2.5 text-sm'>
                <span className='wrap-break-word min-w-0 text-fg-secondary'>{teamName}</span>
                <span className='shrink-0 font-semibold text-fg-primary'>Removed</span>
              </li>
            ))}
          </ul>
        </NotificationPaneSection>
      )}
      <NotificationPaneSection label='What changed'>
        <NotificationPaneNote icon={Info}>
          {burstTeamNames
            ? 'You no longer see these teams’ activities, tasks or the Pages shared with them. Your tasks there moved to each team’s lead.'
            : `You no longer see ${notification.team.name}’s activities, tasks or the Pages shared with it. Your tasks there moved to the team lead.`}
        </NotificationPaneNote>
      </NotificationPaneSection>
    </NotificationGenericPane>
  )
}

export default KickedOutPane
