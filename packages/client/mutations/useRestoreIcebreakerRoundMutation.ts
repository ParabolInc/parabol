import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useRestoreIcebreakerRoundMutation as TRestoreIcebreakerRoundMutation} from '../__generated__/useRestoreIcebreakerRoundMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import followFacilitatorStage from './handlers/followFacilitatorStage'
import {snackOnError} from './handlers/snackOnError'

const mutation = graphql`
  mutation useRestoreIcebreakerRoundMutation($meetingId: ID!, $roundId: ID!) {
    restoreIcebreakerRound(meetingId: $meetingId, roundId: $roundId) {
      ...useUpdateNewCheckInQuestionMutation_meeting @relay(mask: false)
    }
  }
`

const useRestoreIcebreakerRoundMutation = () => {
  const [commit, submitting] = useMutation<TRestoreIcebreakerRoundMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TRestoreIcebreakerRoundMutation>) => {
    return commit({
      onError: snackOnError(atmosphere, 'restoreIcebreakerRoundError'),
      updater: (store) => followFacilitatorStage(store, store.get(config.variables.meetingId)),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useRestoreIcebreakerRoundMutation
