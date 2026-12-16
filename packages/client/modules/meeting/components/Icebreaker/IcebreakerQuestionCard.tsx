import {useState} from 'react'
import CheckInCardChip from './CheckInCardChip'
import type {CheckInTurn} from './CheckInTurn'
import type {CheckInCardKind} from './checkInCardKinds'
import IcebreakerFacilitatorBar from './IcebreakerFacilitatorBar'
import IcebreakerQuestionText from './IcebreakerQuestionText'

interface Props {
  meetingId: string
  kind: CheckInCardKind
  swapKinds: CheckInCardKind[]
  canWriteWithAI: boolean
  checkInQuestion: string
  isFacilitating: boolean
  turns: CheckInTurn[]
  viewerId: string
}

const IcebreakerQuestionCard = (props: Props) => {
  const {meetingId, kind, swapKinds, canWriteWithAI, checkInQuestion, isFacilitating} = props
  const {turns, viewerId} = props
  const [editRequest, setEditRequest] = useState(0)
  // once someone has answered, only a new question changes it, so everyone answers the same one
  const hasAnswers = turns.some(({isComplete, hasResponse}) => isComplete || hasResponse)
  const isEditable = isFacilitating && !hasAnswers && kind === 'question'
  return (
    <section
      aria-label='Icebreaker question'
      className='w-full rounded-lg border border-hairline bg-surface-card p-4 sidebar-left:p-5 shadow-sm'
    >
      {isFacilitating ? (
        <IcebreakerFacilitatorBar
          meetingId={meetingId}
          kind={kind}
          swapKinds={swapKinds}
          canWriteWithAI={canWriteWithAI}
          turns={turns}
          viewerId={viewerId}
          canEdit={isEditable}
          onEdit={() => setEditRequest((count) => count + 1)}
        />
      ) : (
        <div className='flex text-xs'>
          <CheckInCardChip kind={kind} />
        </div>
      )}
      <IcebreakerQuestionText
        meetingId={meetingId}
        checkInQuestion={checkInQuestion}
        isEditable={isEditable}
        editRequest={editRequest}
      />
    </section>
  )
}

export default IcebreakerQuestionCard
