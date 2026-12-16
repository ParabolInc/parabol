import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {KickedOutPane_notification$key} from '../../../__generated__/KickedOutPane_notification.graphql'
import type {KickedOutPane_viewer$key} from '../../../__generated__/KickedOutPane_viewer.graphql'
import Info from '../../../ui/icons/Info'
import GoToMeetingsButton from '../GoToMeetingsButton'
import getBurstTeamNames from '../getBurstTeamNames'
import type {NotificationBurst} from '../groupNotificationBursts'
import NotificationGenericPane from './NotificationGenericPane'
import NotificationPaneKeyValueList from './NotificationPaneKeyValueList'
import NotificationPaneNote from './NotificationPaneNote'
import NotificationPaneSection from './NotificationPaneSection'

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
          <NotificationPaneKeyValueList
            rows={burstTeamNames.map((teamName, index) => ({
              key: String(index),
              name: teamName,
              value: 'Removed'
            }))}
          />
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
