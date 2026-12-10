import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useSetSupportThreadSeenMutation as TSetSupportThreadSeenMutation} from '../__generated__/useSetSupportThreadSeenMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {isImpersonationSession} from './SetNotificationStatusMutation'

graphql`
  fragment useSetSupportThreadSeenMutation_notification on SetSupportThreadSeenPayload {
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
  mutation useSetSupportThreadSeenMutation($threadId: ID!, $messageId: ID!) {
    setSupportThreadSeen(threadId: $threadId, messageId: $messageId) {
      ...useSetSupportThreadSeenMutation_notification @relay(mask: false)
    }
  }
`

const useSetSupportThreadSeenMutation = () => {
  const [commit, submitting] = useMutation<TSetSupportThreadSeenMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TSetSupportThreadSeenMutation>) => {
    if (isImpersonationSession(atmosphere)) return
    commit({
      onError: () => {},
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useSetSupportThreadSeenMutation
