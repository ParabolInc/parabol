import {motion} from 'motion/react'
import type {ReactNode} from 'react'
import {cn} from '../../ui/cn'
import DemoColorMarker from './DemoColorMarker'
import DemoGroupHeadline from './DemoGroupHeadline'
import DemoReflectionCard from './DemoReflectionCard'
import DemoVoteControl from './DemoVoteControl'
import type {DemoRetroCard} from './demoRetroColumns'

interface Props {
  // the front card first; one card is a card on its own
  cards: readonly DemoRetroCard[]
  // a group's title, null while it's being named; a card on its own has none
  title?: string | null
  isDropTarget?: boolean
  voteCount?: number
  canAddVote?: boolean
  // the dragged card, carried over this one; outside the group's layer, so it passes over every card
  hovering?: ReactNode
  frontLayoutId?: string
  frontVariant?: 'card' | 'dragging'
  frontAccessory?: ReactNode
}

// a card or group as ReflectionGroup draws it: a title strip over the front card, the others
// tucked underneath as slivers, and a count on the seam
const DemoReflectionGroup = (props: Props) => {
  const {cards, title, isDropTarget, voteCount, canAddVote = false, hovering} = props
  const {frontLayoutId, frontVariant = 'card', frontAccessory} = props
  const [front, ...backCards] = cards
  if (!front) return null
  const hasHeadline = title !== undefined
  const isVoting = voteCount !== undefined
  return (
    <div className='relative py-1.5'>
      <div
        className={cn(
          'relative isolate rounded transition-[padding] duration-300 ease-in-out',
          isDropTarget && 'ring-2 ring-accent-strong'
        )}
        style={{paddingBottom: Math.min(backCards.length, 2) * 6}}
      >
        <div
          className={cn(
            'relative w-74 rounded-card transition-shadow duration-200',
            hasHeadline && 'bg-surface-group shadow-[var(--shadow-card)]',
            isDropTarget && 'shadow-[var(--shadow-card-raised)]'
          )}
        >
          {hasHeadline && <DemoColorMarker colors={[...new Set(cards.map(({color}) => color))]} />}
          {hasHeadline && <DemoGroupHeadline title={title} hasVoteRoom={isVoting} />}
          <div className={cn('relative', hasHeadline && 'rounded-b-card bg-surface-group-card')}>
            {backCards.length > 0 && (
              <span className='-top-[9px] absolute right-2.5 z-5 flex h-4 items-start whitespace-nowrap rounded-full bg-surface-card px-[7px] font-semibold text-[11px] text-fg-secondary leading-4 ring-1 ring-hairline'>
                {cards.length} cards
              </span>
            )}
            <motion.div
              layoutId={frontLayoutId}
              transition={{layout: {duration: 0.8, ease: 'easeInOut'}}}
              className='relative z-1'
            >
              <DemoReflectionCard
                text={front.text}
                color={front.color}
                variant={hasHeadline ? 'embedded' : frontVariant}
                hasVoteRoom={isVoting && !hasHeadline}
              />
              {frontAccessory}
            </motion.div>
            {backCards.slice(0, 2).map((card, idx) => (
              <div
                key={card.id}
                className='absolute bottom-0 left-0'
                style={{
                  transform: `translateY(${6 * (idx + 1)}px) scaleX(${(296 - 16 * (idx + 1)) / 296})`,
                  zIndex: -(idx + 1)
                }}
              >
                <DemoReflectionCard text={card.text} />
              </div>
            ))}
          </div>
          {isDropTarget && !hasHeadline && (
            <span className='pointer-events-none absolute inset-0 z-2 rounded-card bg-callout-info-fill' />
          )}
        </div>
        {isVoting && (
          <div className='absolute top-2 right-2 z-10'>
            <DemoVoteControl count={voteCount} canAddVote={canAddVote} />
          </div>
        )}
      </div>
      {hovering}
    </div>
  )
}

export default DemoReflectionGroup
