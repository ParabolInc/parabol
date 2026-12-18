import graphql from 'babel-plugin-relay/macro'
import {useMutation} from 'react-relay'
import type {useSwapIcebreakerQuestionMutation} from '../../../../__generated__/useSwapIcebreakerQuestionMutation.graphql'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import followFacilitatorStage from '../../../../mutations/handlers/followFacilitatorStage'
import {snackOnError} from '../../../../mutations/handlers/snackOnError'
import useRestoreIcebreakerRoundMutation from '../../../../mutations/useRestoreIcebreakerRoundMutation'
import type {IcebreakerCardKind} from './icebreakerCardKinds'

const mutation = graphql`
  mutation useSwapIcebreakerQuestionMutation(
    $meetingId: ID!
    $roundId: ID!
    $kind: IcebreakerCardKind
    $confirmReset: Boolean!
  ) {
    nextIcebreakerQuestion(meetingId: $meetingId, roundId: $roundId, kind: $kind, confirmReset: $confirmReset) {
      ...useUpdateNewCheckInQuestionMutation_meeting @relay(mask: false)
    }
  }
`

const useSwapIcebreakerQuestion = (meetingId: string, roundId: string, confirmReset: boolean) => {
  const atmosphere = useAtmosphere()
  const [nextQuestion, isSwapping] = useMutation<useSwapIcebreakerQuestionMutation>(mutation)
  const [restoreRound] = useRestoreIcebreakerRoundMutation()
  const swapQuestion = (kind?: IcebreakerCardKind) => {
    nextQuestion({
      variables: {meetingId, roundId, kind, confirmReset},
      updater: (store) => followFacilitatorStage(store, store.get(meetingId)),
      onError: snackOnError(atmosphere, 'icebreakerSwapError'),
      onCompleted: (data, errors) => {
        if (errors?.length) return
        const phase = data.nextIcebreakerQuestion.meeting?.phases.find(({roundId}) => roundId)
        const newRoundId = phase?.roundId
        if (!newRoundId || !phase.wasRestarted) return
        atmosphere.eventEmitter.emit('addSnackbar', {
          key: 'icebreakerRoundRestarted',
          autoDismiss: 10,
          message: 'New question for everyone. Previous answers cleared.',
          action: {
            label: 'Undo',
            callback: () => restoreRound({variables: {meetingId, roundId: newRoundId}})
          }
        })
      }
    })
  }
  return [swapQuestion, isSwapping] as const
}

export default useSwapIcebreakerQuestion
