import CheckInCardChip from './CheckInCardChip'
import type {CheckInTurn} from './CheckInTurn'
import type {CheckInCardKind} from './checkInCardKinds'
import type {IcebreakerAIAccess} from './IcebreakerAIAccess'
import IcebreakerQuestionText from './IcebreakerQuestionText'
import IcebreakerSwapRow from './IcebreakerSwapRow'

interface Props {
  meetingId: string
  kind: CheckInCardKind
  swapKinds: CheckInCardKind[]
  aiAccess: IcebreakerAIAccess | null
  checkInQuestion: string
  isFacilitating: boolean
  turns: CheckInTurn[]
  viewerId: string
}

const IcebreakerQuestionCard = (props: Props) => {
  const {meetingId, kind, swapKinds, aiAccess, checkInQuestion, isFacilitating, turns, viewerId} =
    props
  const [firstTurn] = turns
  // once someone has answered, only a swap changes the question, so everyone answers the same one
  const hasAnswers = turns.some(({isComplete, hasResponse}) => isComplete || hasResponse)
  return (
    <section
      aria-label='Icebreaker question'
      className='w-full rounded-lg border border-hairline bg-surface-card p-4 sidebar-left:p-5 shadow-sm'
    >
      <div className='flex items-center justify-between gap-3 text-xs'>
        <CheckInCardChip kind={kind} />
        <span className='text-fg-muted'>Everyone answers this</span>
      </div>
      <IcebreakerQuestionText
        meetingId={meetingId}
        checkInQuestion={checkInQuestion}
        isEditable={isFacilitating && !hasAnswers && kind === 'question'}
      />
      {isFacilitating && firstTurn && (
        <IcebreakerSwapRow
          meetingId={meetingId}
          swapKinds={swapKinds}
          aiAccess={aiAccess}
          firstTurn={firstTurn}
          turns={turns}
          viewerId={viewerId}
        />
      )}
    </section>
  )
}

export default IcebreakerQuestionCard
