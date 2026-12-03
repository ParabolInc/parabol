import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TeamInvitationContent_notification$key} from '~/__generated__/TeamInvitationContent_notification.graphql'
import useAtmosphere from '../../../hooks/useAtmosphere'
import AcceptTeamInvitationMutation from '../../../mutations/AcceptTeamInvitationMutation'
import type {NotificationContentRender} from './NotificationContent'

interface Props {
  notification: TeamInvitationContent_notification$key
  children: NotificationContentRender
}

const TeamInvitationContent = ({notification: notificationRef, children}: Props) => {
  const {
    id: notificationId,
    invitation,
    team
  } = useFragment(
    graphql`
      fragment TeamInvitationContent_notification on NotificationTeamInvitation {
        id
        invitation {
          token
          inviter {
            preferredName
            picture
          }
        }
        team {
          name
        }
      }
    `,
    notificationRef
  )
  const atmosphere = useAtmosphere()
  const navigate = useNavigate()
  const {token, inviter} = invitation
  return children({
    avatar: {kind: 'person', picture: inviter.picture},
    message: (
      <>
        <b>{inviter.preferredName}</b> invited you to the <b>{team.name}</b> team
      </>
    ),
    place: team.name,
    action: {
      label: 'Accept invitation',
      onAct: () => {
        AcceptTeamInvitationMutation(
          atmosphere,
          {notificationId, invitationToken: token},
          {navigate}
        )
      }
    }
  })
}

export default TeamInvitationContent
