import DemoAvatar from './DemoAvatar'
import {DEMO_ICEBREAKER, DEMO_PEOPLE} from './demoSampleData'

interface Props {
  step: number
}

// Each person answers in turn
const DemoIcebreakerScene = ({step}: Props) => {
  const speakerIndex = Math.min(step, DEMO_PEOPLE.length - 1)
  const speaker = DEMO_PEOPLE[speakerIndex]!
  return (
    <div className='flex h-full items-center justify-center p-8'>
      <div className='flex w-full max-w-md flex-col gap-4 rounded-xl border border-hairline bg-surface-card p-6 shadow-sm'>
        <span className='text-fg-secondary text-xs'>Icebreaker · {speaker.name} is answering</span>
        <p className='m-0 font-semibold text-xl leading-7'>{DEMO_ICEBREAKER}</p>
        <div className='flex gap-2'>
          {DEMO_PEOPLE.map((person, idx) => (
            <DemoAvatar key={person.initials} person={person} isActive={idx === speakerIndex} />
          ))}
        </div>
      </div>
    </div>
  )
}

export default DemoIcebreakerScene
