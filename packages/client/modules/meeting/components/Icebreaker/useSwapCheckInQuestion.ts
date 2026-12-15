import useAtmosphere from '../../../../hooks/useAtmosphere'
import NavigateMeetingMutation from '../../../../mutations/NavigateMeetingMutation'
import useRestoreCheckInRoundMutation from '../../../../mutations/useRestoreCheckInRoundMutation'
import useUpdateNewCheckInQuestionMutation from '../../../../mutations/useUpdateNewCheckInQuestionMutation'
import plural from '../../../../utils/plural'

interface SwapOptions {
  meetingId: string
  facilitatorStageId: string
  firstStageId: string
}

const useSwapCheckInQuestion = ({meetingId, facilitatorStageId, firstStageId}: SwapOptions) => {
  const atmosphere = useAtmosphere()
  const [updateQuestion, isSwapping] = useUpdateNewCheckInQuestionMutation()
  const [restoreRound] = useRestoreCheckInRoundMutation()

  const goToStage = (stageId: string) => {
    NavigateMeetingMutation(atmosphere, {meetingId, facilitatorStageId: stageId})
  }

  const undoRestart = (stageIdBeforeRestart: string) => {
    restoreRound({
      variables: {meetingId},
      onCompleted: (_res, errors) => {
        if (!errors && stageIdBeforeRestart !== firstStageId) goToStage(stageIdBeforeRestart)
      }
    })
  }

  // a question that people already answered gets cleared with the new one, so the round starts over
  const swapQuestion = (answerCount: number) => {
    const restartRound = answerCount > 0
    const stageIdBeforeRestart = facilitatorStageId
    updateQuestion({
      variables: {meetingId, checkInQuestion: '', restartRound},
      onCompleted: (_res, errors) => {
        if (errors || !restartRound) return
        if (stageIdBeforeRestart !== firstStageId) goToStage(firstStageId)
        atmosphere.eventEmitter.emit('addSnackbar', {
          key: 'checkInRoundRestarted',
          autoDismiss: 10,
          message: `New question for everyone. ${answerCount} ${plural(answerCount, 'answer')} cleared.`,
          action: {label: 'Undo', callback: () => undoRestart(stageIdBeforeRestart)}
        })
      }
    })
  }

  return [swapQuestion, isSwapping] as const
}

export default useSwapCheckInQuestion
