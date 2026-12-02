import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import {ConnectionHandler} from 'relay-runtime'
import type {useCreateSupportThreadMutation as TCreateSupportThreadMutation} from '../__generated__/useCreateSupportThreadMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import safePutNodeInConn from './handlers/safePutNodeInConn'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useCreateSupportThreadMutation(
    $orgId: ID!
    $content: String!
    $isStaffStarted: Boolean
  ) {
    createSupportThread(orgId: $orgId, content: $content, isStaffStarted: $isStaffStarted) {
      thread {
        id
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
  }
`

type Handlers = {
  onSuccess?: (threadId: string) => void
}

const useCreateSupportThreadMutation = () => {
  const [commit, submitting] = useMutation<TCreateSupportThreadMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (
    config: UseMutationConfig<TCreateSupportThreadMutation>,
    handlers?: Handlers
  ) => {
    const showError = snackOnError(atmosphere, 'createSupportThreadError')
    return commit({
      updater: (store) => {
        const thread = store.getRootField('createSupportThread')?.getLinkedRecord('thread')
        const inbox = store.getRoot().getLinkedRecord('viewer')?.getLinkedRecord('supportInbox')
        if (!thread || !inbox) return
        const openThreads = ConnectionHandler.getConnection(inbox, 'SupportInboxList_threads', {
          filter: 'open',
          search: null
        })
        safePutNodeInConn(openThreads, thread, store, 'lastMessageAt')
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
