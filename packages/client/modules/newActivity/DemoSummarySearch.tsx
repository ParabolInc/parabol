import dayjs from 'dayjs'
import {motion} from 'motion/react'
import HighlightedText from '../../components/HighlightedText'
import useTypedText from '../../hooks/useTypedText'
import {cn} from '../../ui/cn'
import {Description, Search} from '../../ui/icons'
import DemoCursor from './DemoCursor'
import DemoSummaryDashboard from './DemoSummaryDashboard'
import type {DemoStandupQuestion} from './demoStandupSampleData'
import {
  DEMO_SUMMARY_KEYWORD,
  getDemoPastSummaries,
  getDemoSummaryTitle,
  getDemoSummaryUpdates
} from './demoSummarySampleData'

interface Props {
  questions: readonly DemoStandupQuestion[]
  isShowingResults: boolean
}

// Later, on the dashboard: one word from the standup finds its Page among the team's history,
// bolded in each match as the app's search bolds it
const DemoSummarySearch = ({questions, isShowingResults}: Props) => {
  const today = dayjs()
  const [typedQuery] = useTypedText(DEMO_SUMMARY_KEYWORD, {initialText: ''})
  const pastSummaries = getDemoPastSummaries(today)
  const [viewerUpdate] = getDemoSummaryUpdates(questions.length)
  const matchedAnswer =
    viewerUpdate?.answers.find((answer) => answer.toLowerCase().includes(DEMO_SUMMARY_KEYWORD)) ??
    ''
  const todayTitle = getDemoSummaryTitle('Standup', today)
  const results = [
    {title: todayTitle, snippet: `${viewerUpdate?.person.name}: ${matchedAnswer}`},
    ...pastSummaries.flatMap(({title, snippet}) => (snippet ? [{title, snippet}] : []))
  ]
  return (
    <motion.div
      className='relative h-full overflow-hidden'
      initial={{opacity: 0}}
      animate={{opacity: 1}}
      exit={{opacity: 0}}
      transition={{duration: 0.25}}
    >
      <DemoSummaryDashboard
        summaryTitles={[todayTitle, ...pastSummaries.map(({title}) => title)]}
      />
      <div className='absolute inset-x-0 top-16 flex justify-center pl-40'>
        <div className='relative w-[520px] max-w-[90%] rounded-lg bg-surface-raised shadow-dialog'>
          <div className='flex items-center px-4 py-3'>
            <Search className='mr-3 text-[22px] text-fg-primary' />
            <span className='font-light text-lg'>{typedQuery}</span>
            <span className='ml-px h-5 w-px animate-pulse bg-fg-primary' />
          </div>
          {isShowingResults && (
            <motion.div
              className='flex flex-col px-2 pb-2'
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              transition={{duration: 0.25}}
            >
              <span className='px-1 pb-1 font-medium text-xs'>Best matches</span>
              {results.map(({title, snippet}, idx) => (
                <div
                  key={title}
                  className={cn(
                    'flex items-center gap-3 rounded-md px-3 py-1',
                    idx === 0 && 'bg-surface-hover'
                  )}
                >
                  <Description className='shrink-0 text-fg-secondary' />
                  <div className='flex min-w-0 flex-col'>
                    <HighlightedText
                      text={title}
                      query={DEMO_SUMMARY_KEYWORD}
                      className='truncate text-[14px] text-fg-primary'
                    />
                    <HighlightedText
                      text={snippet}
                      query={DEMO_SUMMARY_KEYWORD}
                      className='truncate text-fg-secondary text-xs'
                    />
                  </div>
                </div>
              ))}
            </motion.div>
          )}
          <motion.span
            className='pointer-events-none absolute top-0 left-0'
            initial={false}
            animate={isShowingResults ? {x: 300, y: 80} : {x: 300, y: 34}}
            transition={{duration: 0.6, ease: [0.4, 0, 0.2, 1]}}
          >
            <DemoCursor className='top-0 left-0' />
          </motion.span>
        </div>
      </div>
    </motion.div>
  )
}

export default DemoSummarySearch
