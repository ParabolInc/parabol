import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useClosePollMutation as TUseClosePollMutation} from '../__generated__/useClosePollMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useClosePollMutation_meeting on ClosePollPayload {
    poll {
      ...PollCard_poll
    }
  }
`

const mutation = graphql`
  mutation useClosePollMutation($pollId: ID!) {
    closePoll(pollId: $pollId) {
      ...useClosePollMutation_meeting @relay(mask: false)
    }
  }
`

const useClosePollMutation = () => {
  const [commit, submitting] = useMutation<TUseClosePollMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUseClosePollMutation>) => {
    return commit({
      onError: snackOnError(atmosphere, 'closePollError'),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useClosePollMutation
