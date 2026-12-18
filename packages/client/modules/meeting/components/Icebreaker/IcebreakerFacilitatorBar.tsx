import {Create, Refresh, VisibilityOff} from '../../../../ui/icons'
import IcebreakerBarTool from './IcebreakerBarTool'
import IcebreakerKindTab from './IcebreakerKindTab'
import type {IcebreakerTurn} from './IcebreakerTurn'
import {ICEBREAKER_CARD_KINDS, type IcebreakerCardKind} from './icebreakerCardKinds'
import useSwapIcebreakerQuestion from './useSwapIcebreakerQuestion'

interface Props {
  meetingId: string
  /** the round a new question replaces, so one chosen after the question changed elsewhere is refused */
  roundId: string
  kind: IcebreakerCardKind
  swapKinds: IcebreakerCardKind[]
  turns: IcebreakerTurn[]
  viewerId: string
  canEdit: boolean
  onEdit: () => void
}

// only the facilitator sees this bar, and it says so; the kind tabs stand in for everyone else's kind label
const IcebreakerFacilitatorBar = (props: Props) => {
  const {meetingId, roundId, kind, swapKinds, turns, viewerId, canEdit, onEdit} = props
  const answeredTurns = turns.filter(({isComplete, hasResponse}) => isComplete || hasResponse)
  const [swapQuestion, isSwapping] = useSwapIcebreakerQuestion(
    meetingId,
    roundId,
    answeredTurns.length > 0
  )
  const [firstTurn] = turns
  if (!firstTurn) return null
  const confirmation = answeredTurns.length > 0 ? {answeredTurns, firstTurn, viewerId} : null
  const kindLabel = ICEBREAKER_CARD_KINDS[kind].label.toLowerCase()
  const questionName = kind === 'question' ? 'question' : `${kindLabel} question`
  return (
    <div className='-mx-4 sidebar-left:-mx-5 -mt-4 sidebar-left:-mt-5 mb-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-t-[7px] bg-grape-800 px-3 py-2 text-white dark:bg-grape-950'>
      <span className='flex items-center gap-1.5 font-semibold text-fuscia-100 text-xs'>
        <VisibilityOff className='text-base' />
        Only you
      </span>
      <div role='group' aria-label='Kind of question' className='flex gap-1'>
        {swapKinds.map((swapKind) => (
          <IcebreakerKindTab
            key={swapKind}
            kind={swapKind}
            isSelected={swapKind === kind}
            disabled={isSwapping}
            confirmation={confirmation}
            onSwap={() => swapQuestion(swapKind)}
          />
        ))}
      </div>
      <div className='ml-auto flex gap-1'>
        {kind === 'question' && (
          <IcebreakerBarTool
            label='Edit the question'
            tooltip={canEdit ? 'Edit the question' : 'Answers are in, so refresh to change it'}
            disabled={!canEdit || isSwapping}
            onClick={onEdit}
          >
            <Create className='text-base' />
          </IcebreakerBarTool>
        )}
        <IcebreakerBarTool
          label='New question'
          tooltip={isSwapping ? 'Changing question…' : `New ${questionName}`}
          disabled={isSwapping}
          confirmation={confirmation && {kind, ...confirmation}}
          onClick={() => swapQuestion()}
        >
          <Refresh className='text-base' />
        </IcebreakerBarTool>
      </div>
    </div>
  )
}

export default IcebreakerFacilitatorBar
