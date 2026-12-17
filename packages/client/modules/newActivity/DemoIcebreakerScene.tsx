import {motion} from 'motion/react'
import {Edit, Refresh} from '../../ui/icons'
import DemoAvatar from './DemoAvatar'
import {DEMO_ICEBREAKER, DEMO_PEOPLE} from './demoSampleData'

interface Props {
  step: number
}

const GREETINGS = ['Bonjour', 'Hola', 'Ciao', 'Hallo', 'Olá']

// each step is the next teammate's turn, greeted in another language as the meeting does
const DemoIcebreakerScene = ({step}: Props) => {
  const speakerIndex = Math.min(step, DEMO_PEOPLE.length - 1)
  const speaker = DEMO_PEOPLE[speakerIndex]!
  return (
    <div className='flex h-full items-center justify-center p-8'>
      <div className='flex w-full max-w-[37.5rem] flex-col items-center px-5 text-fg-primary'>
        <motion.div
          key={speaker.initials}
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          className='flex w-full flex-col items-center'
        >
          <div className='flex items-center justify-center pb-4'>
            <DemoAvatar person={speaker} className='size-40 text-5xl' />
          </div>
          <div className='w-full text-center text-2xl'>
            <span className='border-current border-b border-dashed italic'>
              {GREETINGS[speakerIndex % GREETINGS.length]}
            </span>
            , {speaker.name}:
          </div>
        </motion.div>
        <p className='m-0 mt-5 w-full text-center text-2xl leading-8'>{DEMO_ICEBREAKER}</p>
        <div className='mt-3 flex gap-4 text-fg-primary'>
          <Edit className='text-lg' />
          <Refresh className='text-lg' />
        </div>
      </div>
    </div>
  )
}

export default DemoIcebreakerScene
