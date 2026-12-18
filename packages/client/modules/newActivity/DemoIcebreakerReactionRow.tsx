import {cn} from '../../ui/cn'
import {MoreHoriz} from '../../ui/icons'
import {QUICK_REACTIONS} from '../meeting/components/Icebreaker/icebreakerReactions'
import DemoIcebreakerReactionPointer, {
  type ReactionInteraction
} from './DemoIcebreakerReactionPointer'

const BUTTON_CLASS =
  'relative flex h-11 w-11 items-center justify-center rounded-md transition-colors'

interface Props {
  interaction: ReactionInteraction
}

// production's row, with your pointer on its first reaction; a sent reaction leaves no fill behind
const DemoIcebreakerReactionRow = ({interaction}: Props) => (
  <div className='-translate-x-1/2 absolute bottom-4 left-1/2 z-10 flex gap-1 rounded-xl border border-hairline bg-surface-raised p-1 shadow-lg'>
    {QUICK_REACTIONS.map(({reactji, emoji}, idx) => (
      <span
        key={reactji}
        className={cn(
          BUTTON_CLASS,
          'font-sans text-2xl',
          idx === 0 && interaction === 'hovered' && 'bg-surface-hover delay-300'
        )}
      >
        {emoji}
        {idx === 0 && <DemoIcebreakerReactionPointer interaction={interaction} />}
      </span>
    ))}
    <span className={cn(BUTTON_CLASS, 'text-fg-secondary')}>
      <MoreHoriz className='text-2xl' />
    </span>
  </div>
)

export default DemoIcebreakerReactionRow
