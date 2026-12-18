import {useState} from 'react'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useRestoreIcebreakerRoundMutation from '../../../../mutations/useRestoreIcebreakerRoundMutation'
import useUpdateNewCheckInQuestionMutation from '../../../../mutations/useUpdateNewCheckInQuestionMutation'
import plural from '../../../../utils/plural'
import type {IcebreakerCardKind} from './icebreakerCardKinds'

export interface IcebreakerSwap {
  kind: IcebreakerCardKind
  /** AI writes the new question, and the deck deals one when it can't */
  isWrittenByAI?: boolean
}

const useSwapIcebreakerQuestion = (meetingId: string, roundId: string) => {
  const atmosphere = useAtmosphere()
  const [updateQuestion] = useUpdateNewCheckInQuestionMutation()
  const [restoreRound] = useRestoreIcebreakerRoundMutation()
  const [pendingSwap, setPendingSwap] = useState<IcebreakerSwap | null>(null)

  // answers to the old question get cleared with it, so the round starts over from the first turn
  const swapQuestion = (swap: IcebreakerSwap, answerCount: number) => {
    const {kind, isWrittenByAI} = swap
    const restartRound = answerCount > 0
    setPendingSwap(swap)
    updateQuestion({
      variables: {
        meetingId,
        roundId,
        checkInQuestion: '',
        restartRound,
        kind,
        ...(isWrittenByAI && {generate: true})
      },
      onError: (error) => {
        setPendingSwap(null)
        atmosphere.eventEmitter.emit('addSnackbar', {
          key: 'icebreakerSwapError',
          autoDismiss: 8,
          message: error.message
        })
      },
      onCompleted: (_res, errors) => {
        setPendingSwap(null)
        if (errors || !restartRound) return
        atmosphere.eventEmitter.emit('addSnackbar', {
          key: 'icebreakerRoundRestarted',
          autoDismiss: 10,
          message: `New question for everyone. ${answerCount} ${plural(answerCount, 'answer')} cleared.`,
          action: {label: 'Undo', callback: () => restoreRound({variables: {meetingId}})}
        })
      }
    })
  }

  return [swapQuestion, pendingSwap] as const
}

export default useSwapIcebreakerQuestion
