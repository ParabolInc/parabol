import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TeamArchivedContent_notification$key} from '~/__generated__/TeamArchivedContent_notification.graphql'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: TeamArchivedContent_notification$key
  children: NotificationContentRender
}

const TeamArchivedContent = ({notification: notificationRef, children}: Props) => {
  const {archivor, team} = useFragment(
    graphql`
      fragment TeamArchivedContent_notification on NotifyTeamArchived {
        archivor {
          preferredName
          picture
        }
        team {
          name
        }
      }
    `,
    notificationRef
  )
  return children({
    avatar: archivor ? {kind: 'person', picture: archivor.picture} : {kind: 'parabol'},
    message: archivor ? (
      <>
        <b>{archivor.preferredName}</b> archived the team <b>{team.name}</b>
      </>
    ) : (
      <>
        The team <b>{team.name}</b> was archived
      </>
    ),
    place: team.name,
    action: null
  })
}

export default TeamArchivedContent
