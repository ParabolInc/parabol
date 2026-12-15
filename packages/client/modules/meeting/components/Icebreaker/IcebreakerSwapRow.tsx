import {Button} from '../../../../ui/Button/Button'
import type {CheckInTurn} from './CheckInTurn'
import {CHECK_IN_CARD_KINDS, type CheckInCardKind} from './checkInCardKinds'
import type {IcebreakerAIAccess} from './IcebreakerAIAccess'
import IcebreakerGenerateButton from './IcebreakerGenerateButton'
import IcebreakerSwapConfirm from './IcebreakerSwapConfirm'
import useSwapCheckInQuestion from './useSwapCheckInQuestion'

interface Props {
  meetingId: string
  swapKinds: CheckInCardKind[]
  aiAccess: IcebreakerAIAccess | null
  firstTurn: CheckInTurn
  turns: CheckInTurn[]
  viewerId: string
}

const IcebreakerSwapRow = ({meetingId, swapKinds, aiAccess, firstTurn, turns, viewerId}: Props) => {
  const [swapQuestion, pendingChoice] = useSwapCheckInQuestion(meetingId)
  const isSwapping = pendingChoice !== null
  const answeredTurns = turns.filter(({isComplete, hasResponse}) => isComplete || hasResponse)
  const hasAnswers = answeredTurns.length > 0
  return (
    <div className='mt-4 flex flex-wrap items-center gap-x-2 gap-y-2 border-hairline border-t pt-3'>
      <span className='mr-1 text-fg-secondary text-xs'>New question for everyone</span>
      {swapKinds.map((kind) => {
        const {label, Icon} = CHECK_IN_CARD_KINDS[kind]
        const kindButton = (
          <Button
            key={kind}
            variant='outline'
            size='sm'
            disabled={isSwapping}
            onClick={hasAnswers ? undefined : () => swapQuestion(kind, 0)}
            className='gap-1'
          >
            <Icon className='text-sm' />
            {label}
          </Button>
        )
        if (!hasAnswers) return kindButton
        return (
          <IcebreakerSwapConfirm
            key={kind}
            kind={kind}
            answeredTurns={answeredTurns}
            firstTurn={firstTurn}
            viewerId={viewerId}
            onConfirm={() => swapQuestion(kind, answeredTurns.length)}
          >
            {kindButton}
          </IcebreakerSwapConfirm>
        )
      })}
      {aiAccess && (
        <IcebreakerGenerateButton
          aiAccess={aiAccess}
          answeredTurns={answeredTurns}
          firstTurn={firstTurn}
          viewerId={viewerId}
          isGenerating={pendingChoice === 'generate'}
          onGenerate={(onUpgradeRequired) =>
            swapQuestion('generate', answeredTurns.length, onUpgradeRequired)
          }
        />
      )}
      <p className='m-0 w-full text-fg-muted text-xs'>
        Clears everyone’s answers. Undo brings them back.
      </p>
    </div>
  )
}

export default IcebreakerSwapRow
