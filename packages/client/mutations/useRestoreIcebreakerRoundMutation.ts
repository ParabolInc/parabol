import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useRestoreIcebreakerRoundMutation as TRestoreIcebreakerRoundMutation} from '../__generated__/useRestoreIcebreakerRoundMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import type {SharedUpdater} from '../types/relayMutations'
import followFacilitatorStage from './handlers/followFacilitatorStage'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useRestoreIcebreakerRoundMutation_meeting on RestoreIcebreakerRoundPayload {
    meeting {
      id
      facilitatorStageId
      phases {
        id
        stages {
          id
          isComplete
          ... on CheckInStage {
            hasResponse
            response {
              ...useUpdateIcebreakerResponseMutation_response @relay(mask: false)
            }
          }
        }
        ... on CheckInPhase {
          checkInQuestion
          clearedTurnCount
          icebreakerKind
          icebreakerRoundId
          icebreakerCard {
            id
            spectrumPicture
            spectrumEnds {
              label
              description
            }
          }
        }
      }
    }
  }
`

const mutation = graphql`
  mutation useRestoreIcebreakerRoundMutation($meetingId: ID!) {
    restoreIcebreakerRound(meetingId: $meetingId) {
      ...useRestoreIcebreakerRoundMutation_meeting @relay(mask: false)
    }
  }
`

export const restoreIcebreakerRoundMeetingUpdater: SharedUpdater<
  TRestoreIcebreakerRoundMutation['response']['restoreIcebreakerRound']
> = (payload, {store}) => {
  followFacilitatorStage(store, payload.getLinkedRecord('meeting'))
}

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
