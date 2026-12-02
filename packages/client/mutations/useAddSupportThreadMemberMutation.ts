import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useAddSupportThreadMemberMutation as TAddSupportThreadMemberMutation} from '../__generated__/useAddSupportThreadMemberMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useAddSupportThreadMemberMutation($threadId: ID!, $userId: ID!) {
    addSupportThreadMember(threadId: $threadId, userId: $userId) {
      thread {
        id
        ...OrgContextPanel_thread
      }
    }
  }
`

type Handlers = {
  onSuccess?: () => void
}

const useAddSupportThreadMemberMutation = () => {
  const [commit, submitting] = useMutation<TAddSupportThreadMemberMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (
    config: UseMutationConfig<TAddSupportThreadMemberMutation>,
    handlers?: Handlers
  ) => {
    const showError = snackOnError(atmosphere, 'addSupportThreadMemberError')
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

export default useAddSupportThreadMemberMutation
