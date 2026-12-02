import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useAddSupportMessageMutation as TAddSupportMessageMutation} from '../__generated__/useAddSupportMessageMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useAddSupportMessageMutation($threadId: ID!, $content: String!, $isInternal: Boolean) {
    addSupportMessage(threadId: $threadId, content: $content, isInternal: $isInternal) {
      thread {
        id
        lastMessageAt
        ...SupportInboxRow_thread
        messages {
          ...SupportMessageList_messages
        }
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
  onSuccess?: () => void
}

const useAddSupportMessageMutation = () => {
  const [commit, submitting] = useMutation<TAddSupportMessageMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TAddSupportMessageMutation>, handlers?: Handlers) => {
    const showError = snackOnError(atmosphere, 'addSupportMessageError')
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

export default useAddSupportMessageMutation
