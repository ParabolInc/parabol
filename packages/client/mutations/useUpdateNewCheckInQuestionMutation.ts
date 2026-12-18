import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useUpdateNewCheckInQuestionMutation as TUpdateNewCheckInQuestionMutation} from '../__generated__/useUpdateNewCheckInQuestionMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import type {SharedUpdater} from '../types/relayMutations'
import followFacilitatorStage from './handlers/followFacilitatorStage'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useUpdateNewCheckInQuestionMutation_meeting on UpdateNewCheckInQuestionPayload {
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
  mutation useUpdateNewCheckInQuestionMutation(
    $meetingId: ID!
    $roundId: ID
    $checkInQuestion: String!
    $restartRound: Boolean
    $kind: IcebreakerCardKind
    $generate: Boolean
  ) {
    updateNewCheckInQuestion(
      meetingId: $meetingId
      roundId: $roundId
      checkInQuestion: $checkInQuestion
      restartRound: $restartRound
      kind: $kind
      generate: $generate
    ) {
      ...useUpdateNewCheckInQuestionMutation_meeting @relay(mask: false)
    }
  }
`

export const updateNewCheckInQuestionMeetingUpdater: SharedUpdater<
  TUpdateNewCheckInQuestionMutation['response']['updateNewCheckInQuestion']
> = (payload, {store}) => {
  followFacilitatorStage(store, payload.getLinkedRecord('meeting'))
}

const useUpdateNewCheckInQuestionMutation = () => {
  const [commit, submitting] = useMutation<TUpdateNewCheckInQuestionMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUpdateNewCheckInQuestionMutation>) => {
    return commit({
      onError: snackOnError(atmosphere, 'updateNewCheckInQuestionError'),
      updater: (store) => followFacilitatorStage(store, store.get(config.variables.meetingId)),
      optimisticUpdater: (store) => {
        const {meetingId, checkInQuestion} = config.variables
        if (!checkInQuestion) return
        const checkInPhase = store
          .get(meetingId)
          ?.getLinkedRecords('phases')
          ?.find((phase) => phase?.getValue('__typename') === 'CheckInPhase')
        checkInPhase?.setValue(checkInQuestion, 'checkInQuestion')
      },
      ...config
    })
  }
  return [execute, submitting] as const
}

export default useUpdateNewCheckInQuestionMutation
