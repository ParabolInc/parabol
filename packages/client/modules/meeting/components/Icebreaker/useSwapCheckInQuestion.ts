import {useState} from 'react'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useRestoreCheckInRoundMutation from '../../../../mutations/useRestoreCheckInRoundMutation'
import useUpdateNewCheckInQuestionMutation from '../../../../mutations/useUpdateNewCheckInQuestionMutation'
import plural from '../../../../utils/plural'
import getMutationError from '../../../../utils/relay/getMutationError'
import type {CheckInCardKind} from './checkInCardKinds'

export type CheckInSwapChoice = CheckInCardKind | 'generate'

const useSwapCheckInQuestion = (meetingId: string) => {
  const atmosphere = useAtmosphere()
  const [updateQuestion] = useUpdateNewCheckInQuestionMutation()
  const [restoreRound] = useRestoreCheckInRoundMutation()
  const [pendingChoice, setPendingChoice] = useState<CheckInSwapChoice | null>(null)

  // answers to the old question get cleared with it, so the round starts over from the first turn
  const swapQuestion = (
    choice: CheckInSwapChoice,
    answerCount: number,
    onUpgradeRequired?: () => void
  ) => {
    const restartRound = answerCount > 0
    setPendingChoice(choice)
    updateQuestion({
      variables: {
        meetingId,
        checkInQuestion: '',
        restartRound,
        ...(choice === 'generate' ? {generate: true} : {kind: choice})
      },
      onError: (error) => {
        setPendingChoice(null)
        // the count shown can be stale, and the server has the final say on Starter's AI meetings
        if (onUpgradeRequired && getMutationError(error).code === 'UPGRADE_REQUIRED') {
          onUpgradeRequired()
          return
        }
        atmosphere.eventEmitter.emit('addSnackbar', {
          key: 'checkInSwapError',
          autoDismiss: 8,
          message: error.message
        })
      },
      onCompleted: (_res, errors) => {
        setPendingChoice(null)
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

  return [swapQuestion, pendingChoice] as const
}

export default useSwapCheckInQuestion
