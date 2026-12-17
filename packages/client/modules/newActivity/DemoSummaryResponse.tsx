import HighlightedText from '../../components/HighlightedText'
import {cn} from '../../ui/cn'
import plural from '../../utils/plural'
import DemoAvatar from './DemoAvatar'
import type {DemoPerson} from './demoSampleData'

interface Props {
  person: DemoPerson
  questions: readonly {question: string}[]
  answers: readonly string[]
  // a word a search found, marked with weight as well as colour
  highlight: string | null
  className?: string
}

// the most a block shows, so two of them fit the board whatever the template asks
const SHOWN_ANSWER_LIMIT = 3

// one person's update as the summary Page keeps it: who wrote it, each question and its answer
const DemoSummaryResponse = ({person, questions, answers, highlight, className}: Props) => {
  const hiddenCount = Math.max(0, questions.length - SHOWN_ANSWER_LIMIT)
  return (
    <div className={cn('flex flex-col gap-1.5 rounded-lg border border-hairline p-2.5', className)}>
      <div className='flex items-center gap-2'>
        <DemoAvatar person={person} className='size-5 text-[9px]' />
        <span className='font-semibold text-sm'>{person.name}</span>
      </div>
      {questions.slice(0, SHOWN_ANSWER_LIMIT).map(({question}, idx) => (
        <div key={`${idx}:${question}`} className='flex flex-col'>
          <span className='truncate font-semibold text-fg-secondary text-xs leading-4'>
            {question}
          </span>
          <HighlightedText
            text={answers[idx] ?? ''}
            query={highlight ?? ''}
            variant='mark'
            className='text-sm leading-5 [&_mark]:rounded-sm [&_mark]:bg-gold-300 [&_mark]:px-0.5 [&_mark]:font-semibold [&_mark]:text-slate-900'
          />
        </div>
      ))}
      {hiddenCount > 0 && (
        <span className='text-fg-muted text-xs'>
          +{hiddenCount} more {plural(hiddenCount, 'answer')}
        </span>
      )}
    </div>
  )
}

export default DemoSummaryResponse
