import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useCreateSupportThreadMutation as TCreateSupportThreadMutation} from '../__generated__/useCreateSupportThreadMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import putSupportThreadInOpenInbox from './handlers/putSupportThreadInOpenInbox'
import putSupportThreadInViewerList from './handlers/putSupportThreadInViewerList'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useCreateSupportThreadMutation_staffInbox on CreateSupportThreadPayload {
    thread {
      id
      status
      lastMessageAt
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
  fragment useCreateSupportThreadMutation_notification on CreateSupportThreadPayload {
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
    }
    user {
      id
      unreadNotificationCount
    }
  }
`

const mutation = graphql`
  mutation useCreateSupportThreadMutation(
    $orgId: ID!
    $content: String!
    $isStaffStarted: Boolean
  ) {
    createSupportThread(orgId: $orgId, content: $content, isStaffStarted: $isStaffStarted) {
      ...useCreateSupportThreadMutation_staffInbox @relay(mask: false)
      ...useCreateSupportThreadMutation_notification @relay(mask: false)
    }
  }
`

type Handlers = {
  onSuccess?: (threadId: string) => void
  onFailure?: () => void
}

const useCreateSupportThreadMutation = () => {
  const [commit, submitting] = useMutation<TCreateSupportThreadMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (
    config: UseMutationConfig<TCreateSupportThreadMutation>,
    handlers?: Handlers
  ) => {
    const showError = (error: {message: string}) => {
      snackOnError(atmosphere, 'createSupportThreadError')(error)
      handlers?.onFailure?.()
    }
    return commit({
      updater: (store) => {
        const thread = store.getRootField('createSupportThread')?.getLinkedRecord('thread')
        putSupportThreadInOpenInbox(thread, store)
        if (!config.variables.isStaffStarted) putSupportThreadInViewerList(thread, store)
      },
      onCompleted: (res, errors) => {
        const error = errors?.[0]
        if (error) {
          showError(error)
          return
        }
        handlers?.onSuccess?.(res.createSupportThread.thread.id)
      },
      onError: showError,
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useCreateSupportThreadMutation
