import {AnimatePresence, motion} from 'motion/react'
import DemoSummaryCapture from './DemoSummaryCapture'
import DemoSummaryPage from './DemoSummaryPage'
import DemoSummarySearch from './DemoSummarySearch'
import type {DemoStandupQuestion} from './demoStandupSampleData'
import {DEMO_SUMMARY_KEYWORD} from './demoSummarySampleData'

interface Props {
  questions: readonly DemoStandupQuestion[]
  step: number
}

const SEARCH_STEP = 3
const RESULTS_STEP = 4
const OPENED_STEP = 5

// Summary: the meeting's updates fly into the Page it leaves (0, 1), which is indexed (2). Later a
// search on the dashboard finds it by one word (3, 4) and opens it with that word marked (5)
const DemoStandupSummaryScene = ({questions, step}: Props) => (
  <AnimatePresence mode='wait' initial={false}>
    {step < SEARCH_STEP ? (
      <DemoSummaryCapture key='capture' questions={questions} step={step} />
    ) : step < OPENED_STEP ? (
      <DemoSummarySearch
        key='search'
        questions={questions}
        isShowingResults={step >= RESULTS_STEP}
      />
    ) : (
      <motion.div
        key='opened'
        className='flex h-full items-center justify-center p-4'
        initial={{opacity: 0, y: 8}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: 0.3}}
      >
        <div className='h-full max-h-[520px] w-[480px]'>
          <DemoSummaryPage
            questions={questions}
            hasLanded
            isSearchable
            highlight={DEMO_SUMMARY_KEYWORD}
          />
        </div>
      </motion.div>
    )}
  </AnimatePresence>
)

export default DemoStandupSummaryScene
