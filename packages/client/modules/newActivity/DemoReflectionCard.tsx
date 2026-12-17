import {cn} from '../../ui/cn'
import {AddReactionOutlined} from '../../ui/icons'
import DemoColorMarker from './DemoColorMarker'

interface Props {
  text: string
  // the prompt's colour in the corner, from Group on
  color?: string
  // a card being dragged lifts higher; the front card of a group sits flat in it
  variant?: 'card' | 'dragging' | 'embedded'
  hasVoteRoom?: boolean
  // Discuss shows each card's reactions
  reactions?: readonly string[]
  className?: string
}

const DemoReflectionCard = (props: Props) => {
  const {text, color, variant = 'card', hasVoteRoom, reactions, className} = props
  return (
    <div
      className={cn(
        'relative w-74 rounded-card bg-surface-card py-2 transition-[box-shadow,background-color] duration-1000',
        variant === 'card' && 'shadow-[var(--shadow-card)]',
        variant === 'dragging' && 'shadow-[var(--shadow-card-dragging)]',
        variant === 'embedded' && 'rounded-none bg-transparent shadow-none',
        className
      )}
    >
      {color && variant !== 'embedded' && <DemoColorMarker colors={[color]} />}
      <div className='px-4 text-fg-primary text-sm leading-5'>
        {hasVoteRoom && <span className='float-right h-5 w-24' />}
        {text}
      </div>
      {reactions && (
        <div className='flex items-center gap-2 px-4 pt-2'>
          {reactions.map((reaction) => (
            <span
              key={reaction}
              className='flex h-6 items-center gap-1 rounded-md border border-hairline-strong px-1.5 text-fg-primary text-xs'
            >
              {reaction}
            </span>
          ))}
          <AddReactionOutlined className='text-fg-secondary text-lg' />
        </div>
      )}
    </div>
  )
}

export default DemoReflectionCard
