import IcebreakerSpeakingRings from '../meeting/components/Icebreaker/IcebreakerSpeakingRings'
import DemoAvatar from './DemoAvatar'
import {DEMO_ICEBREAKER} from './demoIcebreakerSampleData'
import type {DemoPerson} from './demoSampleData'

interface Props {
  speaker: DemoPerson
}

const DemoIcebreakerSpeakerHeader = ({speaker}: Props) => (
  <div className='flex flex-col items-center gap-3'>
    <div className='relative'>
      <IcebreakerSpeakingRings />
      <DemoAvatar person={speaker} className='relative size-24 text-3xl' />
    </div>
    <div className='w-auto break-words text-center text-xl'>
      <span className='border-current border-b border-dashed italic'>
        {DEMO_ICEBREAKER.greeting}
      </span>
      {`, ${speaker.name}`}
    </div>
  </div>
)

export default DemoIcebreakerSpeakerHeader
