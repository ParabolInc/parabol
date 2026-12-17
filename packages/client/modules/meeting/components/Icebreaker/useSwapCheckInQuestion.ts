import {useState} from 'react'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useRestoreCheckInRoundMutation from '../../../../mutations/useRestoreCheckInRoundMutation'
import useUpdateNewCheckInQuestionMutation from '../../../../mutations/useUpdateNewCheckInQuestionMutation'
import plural from '../../../../utils/plural'
import getMutationError from '../../../../utils/relay/getMutationError'
import type {CheckInCardKind} from './checkInCardKinds'

export interface CheckInSwap {
  kind: CheckInCardKind
  /** AI writes the new question instead of the deck dealing one */
  isWrittenByAI?: boolean
}

const useSwapCheckInQuestion = (meetingId: string) => {
  const atmosphere = useAtmosphere()
  const [updateQuestion] = useUpdateNewCheckInQuestionMutation()
  const [restoreRound] = useRestoreCheckInRoundMutation()
  const [pendingSwap, setPendingSwap] = useState<CheckInSwap | null>(null)

  // answers to the old question get cleared with it, so the round starts over from the first turn
  const swapQuestion = (swap: CheckInSwap, answerCount: number) => {
    const {kind, isWrittenByAI} = swap
    const restartRound = answerCount > 0
    setPendingSwap(swap)
    updateQuestion({
      variables: {
        meetingId,
        checkInQuestion: '',
        restartRound,
        kind,
        ...(isWrittenByAI && {generate: true})
      },
      onError: (error) => {
        setPendingSwap(null)
        // a Starter team out of AI meetings, or one whose count was stale, still gets the deck's next one of the same kind
        if (isWrittenByAI && getMutationError(error).code === 'UPGRADE_REQUIRED') {
          swapQuestion({kind}, answerCount)
          return
        }
        atmosphere.eventEmitter.emit('addSnackbar', {
          key: 'checkInSwapError',
          autoDismiss: 8,
          message: error.message
        })
      },
      onCompleted: (_res, errors) => {
        setPendingSwap(null)
        if (errors || !restartRound) return
        atmosphere.eventEmitter.emit('addSnackbar', {
          key: 'checkInRoundRestarted',
          autoDismiss: 10,
          message: `New question for everyone. ${answerCount} ${plural(answerCount, 'answer')} cleared.`,
          action: {label: 'Undo', callback: () => restoreRound({variables: {meetingId}})}
        })
      }
    })
  }

  return [swapQuestion, pendingSwap] as const
}

export default useSwapCheckInQuestion
