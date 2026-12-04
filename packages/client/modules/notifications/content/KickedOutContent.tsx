import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {KickedOutContent_notification$key} from '~/__generated__/KickedOutContent_notification.graphql'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: KickedOutContent_notification$key
  children: NotificationContentRender
}

const KickedOutContent = ({notification: notificationRef, children}: Props) => {
  const {evictor, team} = useFragment(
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
  return children({
    avatar: {kind: 'person', picture: evictor.picture},
    message: (
      <>
        <b>{evictor.preferredName}</b> removed you from the <b>{team.name}</b> team
      </>
    ),
    place: team.name,
    action: null
  })
}

export default KickedOutContent
