import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useSetSupportThreadStatusMutation as TSetSupportThreadStatusMutation} from '../__generated__/useSetSupportThreadStatusMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useSetSupportThreadStatusMutation_staffInbox on SetSupportThreadStatusPayload {
    thread {
      id
      lastMessageAt
      ...StaffThreadHeader_thread
      ...SupportInboxRow_thread
    }
    user {
      id
      supportInbox {
        ...SupportInboxTabs_inbox
      }
    }
  }
`

graphql`
  fragment useSetSupportThreadStatusMutation_notification on SetSupportThreadStatusPayload {
    thread {
      id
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
    }
    user {
      id
      unreadNotificationCount
    }
  }
`

const mutation = graphql`
  mutation useSetSupportThreadStatusMutation($threadId: ID!, $status: SupportThreadStatusEnum!) {
    setSupportThreadStatus(threadId: $threadId, status: $status) {
      ...useSetSupportThreadStatusMutation_staffInbox @relay(mask: false)
      ...useSetSupportThreadStatusMutation_notification @relay(mask: false)
    }
  }
`

type Handlers = {
  onSuccess?: () => void
}

const useSetSupportThreadStatusMutation = () => {
  const [commit, submitting] = useMutation<TSetSupportThreadStatusMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (
    config: UseMutationConfig<TSetSupportThreadStatusMutation>,
    handlers?: Handlers
  ) => {
    const showError = snackOnError(atmosphere, 'setSupportThreadStatusError')
    return commit({
      onCompleted: (_res, errors) => {
        const error = errors?.[0]
        if (error) {
          showError(error)
          return
        }
        handlers?.onSuccess?.()
      },
      onError: showError,
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useSetSupportThreadStatusMutation
