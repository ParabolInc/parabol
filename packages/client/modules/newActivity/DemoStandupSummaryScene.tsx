import {AnimatePresence, motion} from 'motion/react'
import {useRef, useState} from 'react'
import useResizeObserver from '../../hooks/useResizeObserver'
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
// the height two updates and their Page need; a shorter board shows the whole scene smaller
const SCENE_HEIGHT_PX = 500

// Summary: the meeting's updates fly into the Page it leaves (0, 1), which is indexed (2). Later a
// search on the dashboard finds it by one word (3, 4) and opens it with that word marked (5)
const DemoStandupSummaryScene = ({questions, step}: Props) => {
  const sceneRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useResizeObserver((entries) => {
    const height = entries[0]?.contentRect.height
    if (height) setScale(Math.min(1, height / SCENE_HEIGHT_PX))
  }, sceneRef)
  // laid out at the size that fits once scaled down, which transforms leave alone in every browser
  const fitStyle = {
    width: `${100 / scale}%`,
    height: `${100 / scale}%`,
    transform: `scale(${scale})`
  }
  return (
    <div ref={sceneRef} className='relative h-full w-full overflow-hidden'>
      <div className='absolute top-0 left-0 origin-top-left' style={fitStyle}>
        <AnimatePresence mode='wait' initial={false}>
          {step < SEARCH_STEP ? (
            <DemoSummaryCapture key='capture' questions={questions} step={step} scale={scale} />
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
      </div>
    </div>
  )
}

export default DemoStandupSummaryScene
