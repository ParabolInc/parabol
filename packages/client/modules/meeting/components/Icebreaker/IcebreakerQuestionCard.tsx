import {Chat} from '../../../../ui/icons'
import type {CheckInTurn} from './CheckInTurn'
import IcebreakerQuestionText from './IcebreakerQuestionText'
import IcebreakerSwapRow from './IcebreakerSwapRow'

interface Props {
  meetingId: string
  checkInQuestion: string
  isFacilitating: boolean
  facilitatorStageId: string
  turns: CheckInTurn[]
  viewerId: string
}

const IcebreakerQuestionCard = (props: Props) => {
  const {meetingId, checkInQuestion, isFacilitating, facilitatorStageId, turns, viewerId} = props
  const [firstTurn] = turns
  // once someone has answered, only a swap changes the question, so everyone answers the same one
  const hasAnswers = turns.some(({isComplete}) => isComplete)
  return (
    <section
      aria-label='Icebreaker question'
      className='w-full rounded-lg border border-hairline bg-surface-card p-4 sidebar-left:p-5 shadow-sm'
    >
      <div className='flex items-center justify-between gap-3 text-xs'>
        <span className='inline-flex items-center gap-1 rounded-full bg-fuscia-100 px-2 py-0.5 font-semibold text-grape-700'>
          <Chat className='text-sm' />
          Question
        </span>
        <span className='text-fg-muted'>Everyone answers this</span>
      </div>
      <IcebreakerQuestionText
        meetingId={meetingId}
        checkInQuestion={checkInQuestion}
        isEditable={isFacilitating && !hasAnswers}
      />
      {isFacilitating && firstTurn && (
        <IcebreakerSwapRow
          meetingId={meetingId}
          facilitatorStageId={facilitatorStageId}
          firstTurn={firstTurn}
          turns={turns}
          viewerId={viewerId}
        />
      )}
    </section>
  )
}

export default IcebreakerQuestionCard
