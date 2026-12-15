import {Button} from '../../../../ui/Button/Button'
import {Chat} from '../../../../ui/icons'
import type {CheckInTurn} from './CheckInTurn'
import IcebreakerSwapConfirm from './IcebreakerSwapConfirm'
import useSwapCheckInQuestion from './useSwapCheckInQuestion'

interface Props {
  meetingId: string
  facilitatorStageId: string
  firstTurn: CheckInTurn
  turns: CheckInTurn[]
  viewerId: string
}

const IcebreakerSwapRow = ({meetingId, facilitatorStageId, firstTurn, turns, viewerId}: Props) => {
  const [swapQuestion, isSwapping] = useSwapCheckInQuestion({
    meetingId,
    facilitatorStageId,
    firstStageId: firstTurn.stageId
  })
  const answeredTurns = turns.filter(({isComplete}) => isComplete)
  const hasAnswers = answeredTurns.length > 0
  const questionButton = (
    <Button
      variant='outline'
      size='sm'
      disabled={isSwapping}
      onClick={hasAnswers ? undefined : () => swapQuestion(0)}
      className='gap-1'
    >
      <Chat className='text-sm' />
      Question
    </Button>
  )
  return (
    <div className='mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-hairline border-t pt-3'>
      <span className='text-fg-secondary text-xs'>New question for everyone</span>
      {hasAnswers ? (
        <IcebreakerSwapConfirm
          answeredTurns={answeredTurns}
          firstTurn={firstTurn}
          viewerId={viewerId}
          onConfirm={() => swapQuestion(answeredTurns.length)}
        >
          {questionButton}
        </IcebreakerSwapConfirm>
      ) : (
        questionButton
      )}
      <p className='m-0 w-full text-fg-muted text-xs'>
        Clears everyone’s answers. Undo brings them back.
      </p>
    </div>
  )
}

export default IcebreakerSwapRow
