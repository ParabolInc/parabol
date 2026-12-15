import {motion} from 'motion/react'
import {cn} from '../../ui/cn'
import {Link} from '../../ui/icons'
import DemoAvatar from './DemoAvatar'
import DemoStandupAnswers from './DemoStandupAnswers'
import DemoStandupReplyButton from './DemoStandupReplyButton'
import type {DemoPerson} from './demoSampleData'

interface Props {
  person: DemoPerson
  sharedAt: string
  questions: readonly {question: string; color: string}[]
  answers: readonly string[]
  repliers: readonly DemoPerson[]
  isSelected?: boolean
}

const DemoStandupResponse = (props: Props) => {
  const {person, sharedAt, questions, answers, repliers, isSelected} = props
  return (
    <motion.div
      className='mx-auto flex w-full max-w-[640px] flex-col'
      initial={{opacity: 0}}
      animate={{opacity: 1}}
    >
      <div className='mb-3 flex items-center gap-2 px-2'>
        <DemoAvatar person={person} className='size-12 text-lg' />
        <h3 className='m-0 min-w-0 truncate font-semibold text-base'>{person.name}</h3>
        <span className='flex shrink-0 items-center gap-1 whitespace-nowrap text-fg-muted text-xs'>
          · shared <span className='font-semibold'>{sharedAt}</span>
        </span>
        <span className='ml-auto flex h-7 rounded-md text-fg-secondary'>
          <Link className='size-7 p-0.5' />
        </span>
      </div>
      <div
        className={cn(
          'flex flex-col gap-3.5 rounded-card bg-surface-card p-4 shadow-card',
          isSelected ? 'outline-2 outline-sky-300' : 'outline-none'
        )}
      >
        <DemoStandupAnswers questions={questions} answers={answers} />
        <DemoStandupReplyButton repliers={repliers} />
      </div>
    </motion.div>
  )
}

export default DemoStandupResponse
