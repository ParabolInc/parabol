import dayjs from 'dayjs'
import {motion} from 'motion/react'
import {Search} from '../../ui/icons'
import DemoSummaryResponse from './DemoSummaryResponse'
import type {DemoStandupQuestion} from './demoStandupSampleData'
import {
  DEMO_SUMMARY_TEAM,
  getDemoSummaryTitle,
  getDemoSummaryUpdates
} from './demoSummarySampleData'

interface Props {
  questions: readonly DemoStandupQuestion[]
  // the updates land once they've flown in from the meeting
  hasLanded: boolean
  isSearchable: boolean
  // set while the Page is first indexed, which sweeps over it once
  isIndexing?: boolean
  highlight: string | null
}

// an update appears as the one flying in from the meeting fades over it
const LANDING_DELAY_S = 0.45

// The summary Page a standup leaves, laid out as the app writes one: where it's filed, its title,
// the team and day, and each update
const DemoSummaryPage = (props: Props) => {
  const {questions, hasLanded, isSearchable, isIndexing, highlight} = props
  const today = dayjs()
  const title = getDemoSummaryTitle('Standup', today)
  const updates = getDemoSummaryUpdates(questions.length)
  return (
    <div className='relative flex h-full flex-col overflow-hidden rounded-lg bg-surface-card shadow-card'>
      <div className='flex h-8 shrink-0 items-center gap-1.5 border-hairline border-b px-4 text-fg-secondary text-xs'>
        <span className='shrink-0'>{DEMO_SUMMARY_TEAM} / Meeting Summaries /</span>
        <span className='min-w-0 truncate font-semibold text-fg-primary'>{title}</span>
        {isSearchable && (
          <motion.span
            className='ml-auto flex shrink-0 items-center gap-1 rounded-full border border-hairline bg-surface-well px-2 py-0.5 font-semibold'
            initial={{opacity: 0, scale: 0.9}}
            animate={{opacity: 1, scale: 1}}
            transition={{duration: 0.3}}
          >
            <Search className='size-3.5' />
            Searchable
          </motion.span>
        )}
      </div>
      <div className='flex min-h-0 flex-1 flex-col gap-2 overflow-hidden px-7 py-3 [mask-image:linear-gradient(to_bottom,black_calc(100%-1.5rem),transparent)]'>
        <h3 className='m-0 font-semibold text-xl leading-7'>{title}</h3>
        <p className='m-0 text-sm'>
          <span className='font-semibold'>
            <span className='underline'>{DEMO_SUMMARY_TEAM}</span> — {today.format('MMM D, YYYY')}
          </span>{' '}
          · {updates.length} Responses
        </p>
        {updates.map((update, idx) => (
          <motion.div
            key={update.person.initials}
            data-summary-slot={update.person.initials}
            initial={false}
            animate={{opacity: hasLanded ? 1 : 0}}
            transition={{delay: hasLanded ? LANDING_DELAY_S + idx * 0.25 : 0, duration: 0.2}}
          >
            <DemoSummaryResponse {...update} questions={questions} highlight={highlight} />
          </motion.div>
        ))}
      </div>
      {isIndexing && (
        <motion.div
          className='pointer-events-none absolute inset-x-0 h-24 bg-linear-to-b from-transparent via-sky-500/15 to-transparent'
          initial={{top: '-25%'}}
          animate={{top: '110%'}}
          transition={{duration: 1.1, ease: 'easeInOut'}}
        />
      )}
    </div>
  )
}

export default DemoSummaryPage
