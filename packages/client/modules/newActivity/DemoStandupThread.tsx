import {motion} from 'motion/react'
import {cn} from '../../ui/cn'
import DemoAvatar from './DemoAvatar'
import DemoStandupAnswers from './DemoStandupAnswers'
import DemoThreadComment from './DemoThreadComment'
import {DEMO_PEOPLE, type DemoPerson} from './demoSampleData'

interface Props {
  poster: {person: DemoPerson; sharedAt: string; answers: readonly string[]}
  questions: readonly {question: string; color: string}[]
  comments: readonly {person: DemoPerson; text: string; isShown: boolean}[]
}

// The thread scrolls to its newest comment, so it is cropped at the top rather than the bottom.
// The top fades over the header's padding, so a cropped answer reads as scrolled
const DemoStandupThread = ({poster, questions, comments}: Props) => (
  <div className='flex min-h-0 flex-1 flex-col justify-end overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_1rem)]'>
    <div className='w-full shrink-0 px-3 pt-4 pb-5'>
      <div className='flex items-center pb-3'>
        <DemoAvatar person={poster.person} className='size-12 text-lg' />
        <h3 className='m-0 px-2 font-semibold text-[1.17em]'>
          {poster.person.name}
          <span className='block font-semibold text-fg-muted text-xs'>{poster.sharedAt}</span>
        </h3>
      </div>
      <div className='flex flex-col gap-3.5'>
        <DemoStandupAnswers questions={questions} answers={poster.answers} />
      </div>
    </div>
    <div className='mb-auto' />
    {comments.map(({person, text, isShown}) => (
      <motion.div
        key={person.initials}
        className={cn(!isShown && 'invisible')}
        initial={false}
        animate={{opacity: isShown ? 1 : 0}}
      >
        <DemoThreadComment person={person} subtitle='Just now' isViewer={person === DEMO_PEOPLE[0]}>
          <div className='py-0.5 pr-4 text-sm leading-5'>{text}</div>
        </DemoThreadComment>
      </motion.div>
    ))}
  </div>
)

export default DemoStandupThread
