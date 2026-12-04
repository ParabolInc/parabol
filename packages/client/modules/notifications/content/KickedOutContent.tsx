import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {KickedOutContent_notification$key} from '~/__generated__/KickedOutContent_notification.graphql'
import getBurstTeamNames from '../getBurstTeamNames'
import type {NotificationBurst} from '../groupNotificationBursts'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: KickedOutContent_notification$key
  burst?: NotificationBurst | null
  children: NotificationContentRender
}

const KickedOutContent = ({notification: notificationRef, burst, children}: Props) => {
  const {evictor, organization, team} = useFragment(
    graphql`
      fragment KickedOutContent_notification on NotifyKickedOut {
        evictor {
          preferredName
          picture
        }
        organization {
          name
        }
        team {
          name
        }
      }
    `,
    notificationRef
  )
  const burstTeamNames = getBurstTeamNames(burst)
  return children({
    avatar: {kind: 'person', picture: evictor.picture},
    message: burstTeamNames ? (
      <>
        <b>{evictor.preferredName}</b> removed you from <b>{burstTeamNames.length} teams</b> in{' '}
        <b>{organization.name}</b>
      </>
    ) : (
      <>
        <b>{evictor.preferredName}</b> removed you from the <b>{team.name}</b> team
      </>
    ),
    place: burstTeamNames ? organization.name : team.name,
    action: null
  })
}

export default KickedOutContent
