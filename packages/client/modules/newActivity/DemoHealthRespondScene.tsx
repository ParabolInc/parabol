import {AnimatePresence, motion} from 'motion/react'
import {cn} from '../../ui/cn'

interface Props {
  questions: readonly {category: string; question: string}[]
  step: number
}

const RATINGS = [1, 2, 3, 4, 5]
const PICKED_RATING = 4

// Rating one question per category: the pick lands, then the next category's question slides in
const DemoHealthRespondScene = ({questions, step}: Props) => {
  const shownIndex = step >= 3 ? 1 : 0
  const shown = questions[Math.min(shownIndex, questions.length - 1)]
  if (!shown) return null
  const isPicking = shownIndex === 0
  return (
    <div className='flex h-full items-center justify-center p-8'>
      <AnimatePresence mode='wait' initial={false}>
        <motion.div
          key={shownIndex}
          initial={{opacity: 0, x: 40}}
          animate={{opacity: 1, x: 0}}
          exit={{opacity: 0, x: -40}}
          transition={{duration: 0.3}}
          className='flex w-full max-w-md flex-col gap-4 rounded-xl border border-hairline bg-surface-card p-6 shadow-sm'
        >
          <div className='flex justify-between text-fg-secondary text-xs'>
            <span>{shown.category}</span>
            <span>
              {shownIndex + 1} of {questions.length}
            </span>
          </div>
          <p className='m-0 font-semibold text-xl leading-7'>{shown.question}</p>
          <div className='flex gap-2'>
            {RATINGS.map((rating) => {
              const isHovered = isPicking && step === 1 && rating === PICKED_RATING
              const isPicked = isPicking && step >= 2 && rating === PICKED_RATING
              return (
                <span
                  key={rating}
                  className={cn(
                    'flex h-11 flex-1 items-center justify-center rounded-md border border-hairline-strong font-semibold text-sm transition-colors',
                    isHovered && 'bg-surface-hover',
                    isPicked && 'border-rose-600 bg-rose-600 text-white'
                  )}
                >
                  {rating}
                </span>
              )
            })}
          </div>
          <div className='flex justify-between text-fg-muted text-xs'>
            <span>Strongly disagree</span>
            <span>Strongly agree</span>
          </div>
          <span className='text-fg-secondary text-xs'>Answers are anonymous.</span>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

export default DemoHealthRespondScene
