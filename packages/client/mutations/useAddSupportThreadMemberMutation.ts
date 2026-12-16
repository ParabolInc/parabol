import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useAddSupportThreadMemberMutation as TAddSupportThreadMemberMutation} from '../__generated__/useAddSupportThreadMemberMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useAddSupportThreadMemberMutation_staffInbox on AddSupportThreadMemberPayload {
    thread {
      id
      ...OrgContextPanel_thread
    }
  }
`

graphql`
  fragment useAddSupportThreadMemberMutation_notification on AddSupportThreadMemberPayload {
    thread {
      id
      ...SupportThreadPane_thread
      ...SupportThreadListRow_thread
      ...SupportThreadRow_thread
      status
      subject
      lastMessageAt
      resolvedAt
      resolvedBy {
        userId
        name
      }
      unreadCount
      isStaffOnline
      organization {
        id
        name
      }
      members {
        userId
        name
        picture
        isStaff
      }
    }
    user {
      id
      unreadNotificationCount
    }
  }
`

const mutation = graphql`
  mutation useAddSupportThreadMemberMutation($threadId: ID!, $userId: ID!) {
    addSupportThreadMember(threadId: $threadId, userId: $userId) {
      ...useAddSupportThreadMemberMutation_staffInbox @relay(mask: false)
      ...useAddSupportThreadMemberMutation_notification @relay(mask: false)
    }
  }
`

const useAddSupportThreadMemberMutation = () => {
  const [commit, submitting] = useMutation<TAddSupportThreadMemberMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TAddSupportThreadMemberMutation>) => {
    const showError = snackOnError(atmosphere, 'addSupportThreadMemberError')
    return commit({
      onCompleted: (_res, errors) => {
        const error = errors?.[0]
        if (error) showError(error)
      },
      onError: showError,
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useAddSupportThreadMemberMutation
