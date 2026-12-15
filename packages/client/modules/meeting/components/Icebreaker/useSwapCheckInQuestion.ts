import useAtmosphere from '../../../../hooks/useAtmosphere'
import useRestoreCheckInRoundMutation from '../../../../mutations/useRestoreCheckInRoundMutation'
import useUpdateNewCheckInQuestionMutation from '../../../../mutations/useUpdateNewCheckInQuestionMutation'
import plural from '../../../../utils/plural'
import type {CheckInCardKind} from './checkInCardKinds'

const useSwapCheckInQuestion = (meetingId: string) => {
  const atmosphere = useAtmosphere()
  const [updateQuestion, isSwapping] = useUpdateNewCheckInQuestionMutation()
  const [restoreRound] = useRestoreCheckInRoundMutation()

  // answers to the old question get cleared with it, so the round starts over from the first turn
  const swapQuestion = (kind: CheckInCardKind, answerCount: number) => {
    const restartRound = answerCount > 0
    updateQuestion({
      variables: {meetingId, checkInQuestion: '', restartRound, kind},
      onCompleted: (_res, errors) => {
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

  return [swapQuestion, isSwapping] as const
}

export default useSwapCheckInQuestion
