import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {AcceptTeamInvitationMutation_notification$data} from '~/__generated__/AcceptTeamInvitationMutation_notification.graphql'
import type {AcceptTeamInvitationMutation as TAcceptTeamInvitationMutation} from '../__generated__/AcceptTeamInvitationMutation.graphql'
import type {AcceptTeamInvitationMutation_team$data} from '../__generated__/AcceptTeamInvitationMutation_team.graphql'
import type Atmosphere from '../Atmosphere'
import type {
  NavigateMaybeLocalHandler,
  OnNextHandler,
  SharedUpdater,
  StandardMutation
} from '../types/relayMutations'
import fromTeamMemberId from '../utils/relay/fromTeamMemberId'
import getMutationError, {type MutationError} from '../utils/relay/getMutationError'
import handleAddOrganization from './handlers/handleAddOrganization'
import handleAddTeamMembers from './handlers/handleAddTeamMembers'
import handleAddTeams from './handlers/handleAddTeams'
import handleAuthenticationRedirect from './handlers/handleAuthenticationRedirect'

graphql`
  fragment AcceptTeamInvitationMutation_team on AcceptTeamInvitationPayload {
    teamMember {
      id
      createdAt
      isLead
      isNotRemoved
      teamId
      userId
      user {
        id
        picture
        preferredName
        isConnected
      }
    }
    team {
      name
      sortOrder
    }
  }
`

graphql`
  fragment AcceptTeamInvitationMutation_notification on AcceptTeamInvitationPayload {
    # this is just for the user that accepted the invitation
    team {
      ...DashNavListTeam
      ...MeetingsDashActiveMeetings
      id
      name
      activeMeetings {
        id
      }
      organization {
        id
        isBillingLeader
        name
        isPaid
        orgUserCount {
          activeUserCount
          inactiveUserCount
        }
        picture
        tier
        billingTier
      }
      ...PublicTeamsFrag_team
      membersByName: teamMembers(sortBy: "preferredName") {
        id
        userId
        user {
          id
          preferredName
        }
      }
    }
    meeting {
      id
      ... on TeamPromptMeeting {
        meetingSeries {
          id
          mostRecentMeeting {
            id
          }
        }
      }
    }
    teamMember {
      ...DashboardAvatar_teamMember
    }
    # this is just for the team lead
    teamLead {
      suggestedActions {
        ...TimelineSuggestedAction_suggestedAction @relay(mask: false)
      }
    }
  }
`

graphql`
  fragment AcceptTeamInvitationMutationReply on AcceptTeamInvitationPayload {
    meetingId
    team {
      id
      activeMeetings {
        id
      }
    }
  }
`

const mutation = graphql`
  mutation AcceptTeamInvitationMutation($invitationToken: ID!, $notificationId: ID) {
    acceptTeamInvitation(invitationToken: $invitationToken, notificationId: $notificationId) {
      ...AcceptTeamInvitationMutationReply @relay(mask: false)
      ...AcceptTeamInvitationMutation_notification @relay(mask: false)
    }
  }
`

export const acceptTeamInvitationNotificationUpdater: SharedUpdater<
  AcceptTeamInvitationMutation_notification$data
> = (payload, {store}) => {
  const team = payload.getLinkedRecord('team')
  if (!team) return
  const organization = team.getLinkedRecord('organization')
  handleAddOrganization(organization, store)
  handleAddTeams(team, store)

  const viewer = store.getRoot().getLinkedRecord('viewer')
  if (viewer) {
    // if they checked canAccess before, we need to update it
    viewer.setValue(true, 'canAccess', {
      entity: 'Team',
      id: team.getValue('id')
    })

    // the viewer could have requested the meeting & had it return null
    const requestedMeeting = payload.getLinkedRecord('meeting')
    if (requestedMeeting) {
      const requestedMeetingId = requestedMeeting.getValue('id')
      viewer.setLinkedRecord(requestedMeeting, 'meeting', {
        meetingId: requestedMeetingId
      })
      viewer.setValue(true, 'canAccess', {
        entity: 'Meeting',
        id: requestedMeetingId
      })
    }
    const activeMeetings = team.getLinkedRecords('activeMeetings')
    activeMeetings.forEach((activeMeeting) => {
      const meetingId = activeMeeting.getValue('id')
      viewer.setLinkedRecord(activeMeeting, 'meeting', {meetingId})
    })
  }
}

export const acceptTeamInvitationTeamUpdater: SharedUpdater<
  AcceptTeamInvitationMutation_team$data
> = (payload, {store}) => {
  const teamMember = payload.getLinkedRecord('teamMember')
  handleAddTeamMembers(teamMember, store)
}

export const acceptTeamInvitationTeamOnNext: OnNextHandler<
  AcceptTeamInvitationMutation_team$data
> = (payload, {atmosphere}) => {
  const {team, teamMember} = payload
  const {viewerId} = atmosphere
  if (!team || !teamMember) return
  const {name: teamName} = team
  const {id: teamMemberId, user} = teamMember
  const {preferredName} = user
  const {teamId, userId} = fromTeamMemberId(teamMemberId)
  atmosphere.eventEmitter.emit(
    'removeSnackbar',
    (snack) => snack.key === `pushInvitation:${teamId}:${userId}`
  )

  if (userId !== viewerId) {
    atmosphere.eventEmitter.emit('addSnackbar', {
      autoDismiss: 5,
      key: `acceptTeamInvitation:${teamMemberId}`,
      message: `${preferredName} just joined team ${teamName}`
    })
  }
}

interface LocalHandler extends NavigateMaybeLocalHandler {
  meetingId?: string | null
}

export const snackAcceptTeamInvitationError = (
  atmosphere: Atmosphere,
  {message, code}: MutationError
) => {
  atmosphere.eventEmitter.emit('addSnackbar', {
    autoDismiss: 0,
    key: `acceptTeamInvitation:${message}`,
    message,
    action:
      code === 'ORGANIZATION_LOCKED'
        ? {
            label: 'Contact Sales',
            callback: () => window.open('mailto:love@parabol.co?subject=Overdue Payment')
          }
        : undefined
  })
}

const AcceptTeamInvitationMutation: StandardMutation<
  TAcceptTeamInvitationMutation,
  LocalHandler
> = (
  atmosphere,
  variables,
  {navigate, onCompleted, onError, meetingId: locallyRequestedMeetingId}
) => {
  return commitMutation<TAcceptTeamInvitationMutation>(atmosphere, {
    mutation,
    variables,
    updater: (store) => {
      const payload = store.getRootField('acceptTeamInvitation')
      if (!payload) return
      acceptTeamInvitationNotificationUpdater(payload, {atmosphere, store})
    },
    onError:
      onError ?? ((error) => snackAcceptTeamInvitationError(atmosphere, getMutationError(error))),
    onCompleted: (data, errors) => {
      onCompleted?.(data, errors)
      const fieldError = getMutationError(data, errors)
      if (fieldError) {
        if (!onCompleted) snackAcceptTeamInvitationError(atmosphere, fieldError)
        return
      }
      const {acceptTeamInvitation} = data
      const {team} = acceptTeamInvitation
      if (!team) return
      const {id: teamId, name: teamName} = team
      atmosphere.eventEmitter.emit('addSnackbar', {
        key: `addedToTeam:${teamId}`,
        autoDismiss: 5,
        message: `Congratulations! You’ve been added to team ${teamName}`
      })
      handleAuthenticationRedirect(acceptTeamInvitation, {
        atmosphere,
        navigate,
        meetingId: locallyRequestedMeetingId
      })
    }
  })
}

export default AcceptTeamInvitationMutation
