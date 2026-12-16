import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TeamInvitationContent_notification$key} from '~/__generated__/TeamInvitationContent_notification.graphql'
import useAtmosphere from '../../../hooks/useAtmosphere'
import {snackAcceptTeamInvitationError} from '../../../mutations/AcceptTeamInvitationMutation'
import useAcceptTeamInvitationMutation from '../../../mutations/useAcceptTeamInvitationMutation'
import getMutationError from '../../../utils/relay/getMutationError'
import getTeamInvitationState from '../getTeamInvitationState'
import type {NotificationContentRender} from './NotificationContent'

const ACCEPT_INVITATION_LABEL = 'Accept invitation'
const JOINED_LABEL = 'Joined'
const getJoinedSentence = (teamName: string) => `You joined ${teamName}`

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
          id
          token
          expiresAt
          acceptedAt
          inviter {
            preferredName
            picture
          }
        }
        team {
          id
          name
          isViewerOnTeam
        }
      }
    `,
    notificationRef
  )
  const atmosphere = useAtmosphere()
  const [accept, submitting] = useAcceptTeamInvitationMutation()
  const {token, expiresAt, acceptedAt, inviter} = invitation
  const invitationState = getTeamInvitationState(
    {isViewerOnTeam: team.isViewerOnTeam, acceptedAt, expiresAt},
    Date.now()
  )
  const isJoined = invitationState === 'joined'
  return children({
    avatar: {kind: 'person', picture: inviter.picture},
    message: (
      <>
        <b>{inviter.preferredName}</b> invited you to the <b>{team.name}</b> team
      </>
    ),
    place: team.name,
    action:
      invitationState === 'open' || isJoined
        ? {
            label: ACCEPT_INVITATION_LABEL,
            onAct: (onRefused) => {
              if (submitting) return
              accept({
                variables: {notificationId, invitationToken: token},
                onError: (error) => {
                  snackAcceptTeamInvitationError(atmosphere, getMutationError(error))
                  onRefused()
                }
              })
            }
          }
        : null,
    resolvedLabel: isJoined ? JOINED_LABEL : undefined,
    resolvedSentence: isJoined ? getJoinedSentence(team.name) : undefined
  })
}

export default TeamInvitationContent
