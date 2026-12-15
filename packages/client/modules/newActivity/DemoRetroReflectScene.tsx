import {AnimatePresence, motion} from 'motion/react'
import useTypedText from '../../hooks/useTypedText'
import {type DemoRetroColumn, getDemoRetroCards} from './demoRetroColumns'
import {DEMO_RETRO} from './demoSampleData'

interface Props {
  columns: readonly DemoRetroColumn[]
  step: number
}

// A card is written in the first column and drops into it, then the rest of the team's cards arrive
const DemoRetroReflectScene = ({columns, step}: Props) => {
  const [typed] = useTypedText(step === 1 ? DEMO_RETRO.mine : '', {initialText: ''})
  const teamCards = getDemoRetroCards(columns)
  return (
    <div className='flex h-full gap-3 p-4'>
      {columns.map((column, idx) => {
        const isFirst = idx === 0
        const cards = [
          ...(isFirst && step >= 2 ? [{id: 'mine', text: DEMO_RETRO.mine}] : []),
          ...(step >= 3 ? [teamCards[idx]!] : [])
        ]
        return (
          <div
            key={column.id}
            className='flex min-w-0 flex-1 flex-col gap-2 rounded-xl bg-grape-500/10 p-3'
          >
            <span className='flex items-center gap-1.5 font-semibold text-sm'>
              <span
                className='size-2 shrink-0 rounded-full'
                style={{backgroundColor: column.color}}
              />
              <span className='truncate'>{column.question}</span>
            </span>
            {column.description && (
              <span className='line-clamp-2 text-fg-secondary text-xs italic'>
                {column.description}
              </span>
            )}
            <div className='min-h-9 rounded-md border border-hairline bg-surface-card px-2.5 py-2 text-fg-muted text-xs'>
              {isFirst && step === 1 ? (
                <span className='text-fg-primary'>{typed}</span>
              ) : (
                'Share your thoughts'
              )}
            </div>
            <AnimatePresence initial={false}>
              {cards.map((card) => (
                <motion.div
                  key={card.id}
                  initial={{opacity: 0, y: -12}}
                  animate={{opacity: 1, y: 0}}
                  className='rounded-md border border-hairline bg-surface-card px-2.5 py-2 text-sm shadow-sm'
                >
                  {card.text}
                </motion.div>
              ))}
            </AnimatePresence>
            {step >= 4 && (
              <span className='mt-auto text-fg-secondary text-xs'>
                {cards.length} team member {cards.length === 1 ? 'reflection' : 'reflections'}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default DemoRetroReflectScene
