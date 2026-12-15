import graphql from 'babel-plugin-relay/macro'
import {type UseMutationConfig, useMutation} from 'react-relay'
import type {useUpdateNewCheckInQuestionMutation as TUpdateNewCheckInQuestionMutation} from '../__generated__/useUpdateNewCheckInQuestionMutation.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment useUpdateNewCheckInQuestionMutation_meeting on UpdateNewCheckInQuestionPayload {
    meeting {
      id
      phases {
        id
        stages {
          id
          isComplete
        }
        ... on CheckInPhase {
          checkInQuestion
          clearedTurnCount
        }
      }
    }
  }
`

const mutation = graphql`
  mutation useUpdateNewCheckInQuestionMutation(
    $meetingId: ID!
    $checkInQuestion: String!
    $restartRound: Boolean
  ) {
    updateNewCheckInQuestion(
      meetingId: $meetingId
      checkInQuestion: $checkInQuestion
      restartRound: $restartRound
    ) {
      ...useUpdateNewCheckInQuestionMutation_meeting @relay(mask: false)
    }
  }
`

const useUpdateNewCheckInQuestionMutation = () => {
  const [commit, submitting] = useMutation<TUpdateNewCheckInQuestionMutation>(mutation)
  const atmosphere = useAtmosphere()
  const execute = (config: UseMutationConfig<TUpdateNewCheckInQuestionMutation>) => {
    return commit({
      onError: snackOnError(atmosphere, 'updateNewCheckInQuestionError'),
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
