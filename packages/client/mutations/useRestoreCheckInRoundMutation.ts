import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useRestoreCheckInRoundMutation as TRestoreCheckInRoundMutation} from '../__generated__/useRestoreCheckInRoundMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import type {SharedUpdater} from '../types/relayMutations'
import followFacilitatorStage from './handlers/followFacilitatorStage'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useRestoreCheckInRoundMutation_meeting on RestoreCheckInRoundPayload {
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
            ...IcebreakerReactions_stage
            response {
              ...useUpdateCheckInResponseMutation_response @relay(mask: false)
            }
          }
        }
        ... on CheckInPhase {
          checkInQuestion
          clearedTurnCount
          checkInCard {
            id
            kind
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
  mutation useRestoreCheckInRoundMutation($meetingId: ID!) {
    restoreCheckInRound(meetingId: $meetingId) {
      ...useRestoreCheckInRoundMutation_meeting @relay(mask: false)
    }
  }
`

export const restoreCheckInRoundMeetingUpdater: SharedUpdater<
  TRestoreCheckInRoundMutation['response']['restoreCheckInRound']
> = (payload, {store}) => {
  followFacilitatorStage(store, payload.getLinkedRecord('meeting'))
}

const useRestoreCheckInRoundMutation = () => {
  const [commit, submitting] = useMutation<TRestoreCheckInRoundMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TRestoreCheckInRoundMutation>) => {
    return commit({
      onError: snackOnError(atmosphere, 'restoreCheckInRoundError'),
      updater: (store) => followFacilitatorStage(store, store.get(config.variables.meetingId)),
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useRestoreCheckInRoundMutation
