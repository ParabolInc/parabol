import {motion} from 'motion/react'
import useTypedText from '../../hooks/useTypedText'
import DemoAvatar from './DemoAvatar'
import {DEMO_PEOPLE, DEMO_REPLY, DEMO_STANDUP_ANSWERS} from './demoSampleData'

interface Props {
  questions: readonly {question: string; color: string}[]
  step: number
}

const POSTERS = [DEMO_PEOPLE[1], DEMO_PEOPLE[2], DEMO_PEOPLE[0]]

// Updates arrive on each person's own time, and a thread opens under one of them
const DemoStandupScene = ({questions, step}: Props) => {
  const [reply] = useTypedText(step >= 5 ? DEMO_REPLY : '', {initialText: ''})
  const shownQuestions = questions.slice(0, 3)
  return (
    <div className='flex h-full gap-4 p-6'>
      <div className='grid min-w-0 flex-1 grid-cols-2 content-start gap-3'>
        {POSTERS.map((person, personIdx) => {
          const isMine = personIdx === 2
          if (isMine && step < 2) return null
          return (
            <motion.div
              key={person.initials}
              initial={isMine ? {opacity: 0, y: 8} : false}
              animate={{opacity: 1, y: 0}}
              className='flex flex-col gap-2 rounded-xl border border-hairline bg-surface-card p-3 shadow-sm'
            >
              <div className='flex items-center gap-2'>
                <DemoAvatar person={person} className='size-7 text-[10px]' />
                <span className='font-semibold text-sm'>{person.name}</span>
              </div>
              {shownQuestions.map(({question, color}, questionIdx) => (
                <div key={question} className='flex flex-col'>
                  <span className='flex items-center gap-1.5 font-semibold text-fg-secondary text-xs'>
                    <span className='size-1.5 rounded-full' style={{backgroundColor: color}} />
                    <span className='truncate'>{question}</span>
                  </span>
                  <span className='text-sm'>
                    {DEMO_STANDUP_ANSWERS[personIdx]?.[questionIdx % 3]}
                  </span>
                </div>
              ))}
              {personIdx === 0 && step >= 3 && (
                <span className='font-semibold text-aqua-700 text-xs dark:text-aqua-300'>
                  {step >= 6 ? '2 replies' : '1 reply'}
                </span>
              )}
            </motion.div>
          )
        })}
      </div>
      {step >= 3 && (
        <motion.div
          initial={{opacity: 0, x: 24}}
          animate={{opacity: 1, x: 0}}
          className='flex w-64 shrink-0 flex-col gap-3 rounded-xl border border-hairline bg-surface-card p-4 shadow-sm'
        >
          <span className='font-semibold text-sm'>Thread on {POSTERS[0]?.name}’s update</span>
          <span className='rounded-md bg-surface-well px-3 py-2 text-fg-secondary text-xs'>
            {DEMO_STANDUP_ANSWERS[0]?.[0]}
          </span>
          {step >= 4 && (
            <div className='flex items-start gap-2 text-sm'>
              <DemoAvatar person={DEMO_PEOPLE[3]} className='size-6 text-[9px]' />
              Is it the upload proxy again?
            </div>
          )}
          {step >= 5 && (
            <div className='flex items-start gap-2 text-sm'>
              <DemoAvatar person={DEMO_PEOPLE[0]} className='size-6 text-[9px]' />
              <span className='min-h-5 flex-1 rounded-md border border-hairline-field px-2 py-0.5'>
                {reply}
              </span>
            </div>
          )}
        </motion.div>
      )}
    </div>
  )
}

export default DemoStandupScene
