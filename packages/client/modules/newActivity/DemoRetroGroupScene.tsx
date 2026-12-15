import {LayoutGroup, motion} from 'motion/react'
import {type DemoRetroColumn, getDemoRetroCards} from './demoRetroColumns'
import {DEMO_RETRO} from './demoSampleData'

interface Props {
  columns: readonly DemoRetroColumn[]
  isVoting: boolean
  step: number
}

const VOTED_GROUPS_BY_STEP = [0, 0, 1, 0, 2, 0, 0]

const DemoRetroGroupScene = ({columns, isVoting, step}: Props) => {
  const teamCards = getDemoRetroCards(columns)
  const firstColor = columns[0]?.color ?? ''
  const dragged = {id: 'theirs', text: DEMO_RETRO.theirs, color: firstColor}
  const target = teamCards[1] ?? teamCards[0]
  const isGrouped = isVoting || step >= 2
  const topicTitle = isVoting || step >= 3 ? DEMO_RETRO.topic : ''
  const groups = [
    {
      id: 'topic',
      title: isGrouped ? topicTitle : null,
      cards: [target, ...(isGrouped ? [dragged] : [])]
    },
    {id: 'mine', title: null, cards: [{id: 'mine', text: DEMO_RETRO.mine, color: firstColor}]},
    ...teamCards
      .filter((card) => card !== target)
      .map((card) => ({id: card.id, title: null, cards: [card]})),
    ...(isGrouped ? [] : [{id: 'dragged', title: null, cards: [dragged]}])
  ]
  const voteCountOf = (groupIdx: number) =>
    isVoting
      ? VOTED_GROUPS_BY_STEP.slice(0, step + 1).filter((votedIdx) => votedIdx === groupIdx).length
      : 0
  return (
    <LayoutGroup>
      <div className='grid h-full grid-cols-3 content-start items-start gap-3 p-5'>
        {groups.map((group, groupIdx) => (
          <motion.div
            key={group.id}
            layout
            className='flex flex-col gap-1.5 rounded-xl border border-hairline bg-surface-card p-2.5 shadow-sm'
          >
            {group.title !== null && (
              <span className='min-h-5 font-semibold text-sm'>{group.title}</span>
            )}
            {group.cards.map(
              (card) =>
                card && (
                  <motion.div
                    key={card.id}
                    layoutId={`demo-card-${card.id}`}
                    className='rounded-md border-l-4 bg-surface-well px-2 py-1.5 text-xs'
                    style={{borderLeftColor: card.color}}
                  >
                    {card.text}
                  </motion.div>
                )
            )}
            {isVoting && (
              <span className='flex h-2.5 gap-1'>
                {Array.from({length: voteCountOf(groupIdx)}, (_, idx) => (
                  <motion.span
                    key={idx}
                    initial={{scale: 0}}
                    animate={{scale: 1}}
                    className='size-2.5 rounded-full bg-grape-500'
                  />
                ))}
              </span>
            )}
          </motion.div>
        ))}
      </div>
    </LayoutGroup>
  )
}

export default DemoRetroGroupScene
