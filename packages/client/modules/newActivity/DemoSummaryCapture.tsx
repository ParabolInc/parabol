import {AnimatePresence, motion} from 'motion/react'
import DemoSummaryPage from './DemoSummaryPage'
import DemoSummaryResponse from './DemoSummaryResponse'
import type {DemoStandupQuestion} from './demoStandupSampleData'
import {getDemoSummaryUpdates} from './demoSummarySampleData'

interface Props {
  questions: readonly DemoStandupQuestion[]
  step: number
}

const LANDED_STEP = 1
const SEARCHABLE_STEP = 2
// half the updates' column and the gap beside it, which centres the Page once they've left
const PAGE_CENTERING_X = -136
// from an update's place in the meeting to its place in the Page, whose left edge it meets, and
// which starts as far down the Page as the updates do beside it
const LANDING_X = 300

// The meeting's updates beside the Page it leaves: they fly into it, then the Page moves to the
// middle and is indexed for search
const DemoSummaryCapture = ({questions, step}: Props) => {
  const updates = getDemoSummaryUpdates(questions.length)
  const hasLanded = step >= LANDED_STEP
  const isSearchable = step >= SEARCHABLE_STEP
  return (
    <motion.div
      className='flex h-full items-center justify-center overflow-hidden p-4'
      exit={{opacity: 0}}
      transition={{duration: 0.25}}
    >
      <motion.div
        className='flex h-full max-h-[520px] gap-8'
        initial={false}
        animate={{x: isSearchable ? PAGE_CENTERING_X : 0}}
        transition={{duration: 0.5, ease: 'easeInOut'}}
      >
        <div className='relative z-10 flex w-60 shrink-0 flex-col gap-2 pt-27'>
          <AnimatePresence initial={false}>
            {!hasLanded &&
              updates.map((update, idx) => (
                <motion.div
                  key={update.person.initials}
                  exit={{
                    x: LANDING_X,
                    opacity: [1, 1, 0],
                    transition: {
                      x: {delay: idx * 0.25, duration: 0.6, ease: 'easeInOut'},
                      opacity: {delay: idx * 0.25, duration: 0.6, times: [0, 0.75, 1]}
                    }
                  }}
                >
                  <DemoSummaryResponse
                    {...update}
                    questions={questions}
                    highlight={null}
                    className='bg-surface-card shadow-card'
                  />
                </motion.div>
              ))}
          </AnimatePresence>
        </div>
        <div className='w-[480px] shrink-0'>
          <DemoSummaryPage
            questions={questions}
            hasLanded={hasLanded}
            isSearchable={isSearchable}
            isIndexing={isSearchable}
            highlight={null}
          />
        </div>
      </motion.div>
    </motion.div>
  )
}

export default DemoSummaryCapture
