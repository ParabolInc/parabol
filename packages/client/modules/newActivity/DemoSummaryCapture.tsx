import {AnimatePresence, motion} from 'motion/react'
import {useLayoutEffect, useRef, useState} from 'react'
import DemoSummaryPage from './DemoSummaryPage'
import DemoSummaryResponse from './DemoSummaryResponse'
import type {DemoStandupQuestion} from './demoStandupSampleData'
import {getDemoSummaryUpdates} from './demoSummarySampleData'

interface Props {
  questions: readonly DemoStandupQuestion[]
  step: number
  // how much the scene is shrunk to fit, which measured distances on screen are divided by
  scale: number
}

const LANDED_STEP = 1
const SEARCHABLE_STEP = 2
// half the updates' column and the gap beside it, which centres the Page once they've left
const PAGE_CENTERING_X = -136

type Landings = Record<string, {x: number; y: number}>

// The meeting's updates beside the Page it leaves: each flies to its own place in the Page, measured
// while both are drawn, so it lands there whatever the template asks. Then the Page moves to the
// middle and is indexed for search
const DemoSummaryCapture = ({questions, step, scale}: Props) => {
  const updates = getDemoSummaryUpdates(questions.length)
  const hasLanded = step >= LANDED_STEP
  const isSearchable = step >= SEARCHABLE_STEP
  const groupRef = useRef<HTMLDivElement>(null)
  const [landings, setLandings] = useState<Landings>({})
  useLayoutEffect(() => {
    const group = groupRef.current
    if (!group || hasLanded) return
    const rectOf = (selector: string) => group.querySelector(selector)?.getBoundingClientRect()
    const measured = updates.map(({person: {initials}}) => {
      const card = rectOf(`[data-summary-card='${initials}']`)
      const slot = rectOf(`[data-summary-slot='${initials}']`)
      const landing = card &&
        slot && {x: (slot.left - card.left) / scale, y: (slot.top - card.top) / scale}
      return [initials, landing]
    })
    setLandings(Object.fromEntries(measured.filter(([, landing]) => landing)))
  }, [hasLanded, questions.length, scale])
  return (
    <motion.div
      className='flex h-full items-center justify-center overflow-hidden p-4'
      exit={{opacity: 0}}
      transition={{duration: 0.25}}
    >
      <motion.div
        ref={groupRef}
        className='flex h-full max-h-[520px] gap-8'
        initial={false}
        animate={{x: isSearchable ? PAGE_CENTERING_X : 0}}
        transition={{duration: 0.5, ease: 'easeInOut'}}
      >
        <div className='relative z-10 flex w-60 shrink-0 flex-col justify-center gap-2'>
          <AnimatePresence initial={false}>
            {!hasLanded &&
              updates.map((update, idx) => (
                <motion.div
                  key={update.person.initials}
                  data-summary-card={update.person.initials}
                  exit={{
                    ...landings[update.person.initials],
                    opacity: [1, 1, 0],
                    transition: {
                      x: {delay: idx * 0.25, duration: 0.6, ease: 'easeInOut'},
                      y: {delay: idx * 0.25, duration: 0.6, ease: 'easeInOut'},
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
