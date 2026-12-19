import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useVotePollMutation as TUseVotePollMutation} from '../__generated__/useVotePollMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useVotePollMutation_meeting on VotePollPayload {
    poll {
      ...PollCard_poll
    }
  }
`

const mutation = graphql`
  mutation useVotePollMutation($pollId: ID!, $optionIds: [ID!]!) {
    votePoll(pollId: $pollId, optionIds: $optionIds) {
      ...useVotePollMutation_meeting @relay(mask: false)
    }
  }
`

const useVotePollMutation = () => {
  const [commit, submitting] = useMutation<TUseVotePollMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUseVotePollMutation>) => {
    const {pollId, optionIds} = config.variables
    return commit({
      optimisticUpdater: (store) => {
        store.get(pollId)?.setValue([...optionIds], 'viewerOptionIds')
      },
      onError: snackOnError(atmosphere, 'votePollError'),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useVotePollMutation
