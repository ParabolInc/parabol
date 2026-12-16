import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useAcceptTeamInvitationMutation as TUseAcceptTeamInvitationMutation} from '../__generated__/useAcceptTeamInvitationMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import getMutationError from '../utils/relay/getMutationError'
import {
  acceptTeamInvitationNotificationUpdater,
  snackAcceptTeamInvitationError
} from './AcceptTeamInvitationMutation'

const mutation = graphql`
  mutation useAcceptTeamInvitationMutation($invitationToken: ID!, $notificationId: ID) {
    acceptTeamInvitation(invitationToken: $invitationToken, notificationId: $notificationId) {
      ...AcceptTeamInvitationMutationReply @relay(mask: false)
      ...AcceptTeamInvitationMutation_notification @relay(mask: false)
      team {
        id
        isViewerOnTeam
      }
      notifications {
        id
        status
        invitation {
          id
          acceptedAt
        }
      }
    }
  }
`

const useAcceptTeamInvitationMutation = () => {
  const [commit, submitting] = useMutation<TUseAcceptTeamInvitationMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUseAcceptTeamInvitationMutation>) =>
    commit({
      updater: (store) => {
        const payload = store.getRootField('acceptTeamInvitation')
        if (!payload) return
        acceptTeamInvitationNotificationUpdater(payload, {atmosphere, store})
      },
      onError: (error) => snackAcceptTeamInvitationError(atmosphere, getMutationError(error)),
      ...config
    })
  return [execute, submitting] as const
}

export default useAcceptTeamInvitationMutation
