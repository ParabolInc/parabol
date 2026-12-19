import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useSuggestPollMutation as TUseSuggestPollMutation} from '../__generated__/useSuggestPollMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useSuggestPollMutation($discussionId: ID!) {
    suggestPoll(discussionId: $discussionId) {
      title
      options
    }
  }
`

const useSuggestPollMutation = () => {
  const [commit, submitting] = useMutation<TUseSuggestPollMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUseSuggestPollMutation>) => {
    return commit({
      onError: snackOnError(atmosphere, 'suggestPollError'),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useSuggestPollMutation
