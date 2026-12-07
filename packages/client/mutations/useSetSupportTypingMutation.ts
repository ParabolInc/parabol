import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useSetSupportTypingMutation as TSetSupportTypingMutation} from '../__generated__/useSetSupportTypingMutation.graphql'

const mutation = graphql`
  mutation useSetSupportTypingMutation($threadId: ID!, $isTyping: Boolean!, $isInternal: Boolean) {
    setSupportTyping(threadId: $threadId, isTyping: $isTyping, isInternal: $isInternal) {
      thread {
        id
      }
    }
  }
`

const useSetSupportTypingMutation = () => {
  const [commit, submitting] = useMutation<TSetSupportTypingMutation>(mutation)
  const execute = (config: UseMutationConfig<TSetSupportTypingMutation>) => {
    return commit({
      onCompleted: () => {},
      onError: () => {},
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useSetSupportTypingMutation
