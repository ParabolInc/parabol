import IcebreakerFloatingReaction from '../meeting/components/Icebreaker/IcebreakerFloatingReaction'
import {QUICK_REACTIONS} from '../meeting/components/Icebreaker/icebreakerReactions'
import {DEMO_PEOPLE} from './demoSampleData'

const [clap, , heart, , , tada] = QUICK_REACTIONS
// the center of the reaction row's first button, measured from the row's center
const FIRST_BUTTON_LEFT = -144

// in the order they're sent; yours rises from the button your pointer clicks
const BALLOONS = [
  {id: 0, emoji: heart.emoji, senderName: DEMO_PEOPLE[2].name, left: 150, sway: 14, duration: 4.2},
  {id: 1, emoji: tada.emoji, senderName: DEMO_PEOPLE[3].name, left: 40, sway: -18, duration: 4.4},
  {id: 2, emoji: clap.emoji, senderName: 'You', left: FIRST_BUTTON_LEFT, sway: 12, duration: 4.2}
].map((balloon) => ({...balloon, rise: 300}))

const keepLanded = () => {}

interface Props {
  sentCount: number
}

// production's balloons start 104px up, behind a row 76px up; this row is 16px up, so the layer reaches 60px lower
const DemoIcebreakerBalloons = ({sentCount}: Props) => (
  <div aria-hidden className='pointer-events-none absolute inset-x-0 top-0 bottom-[-60px]'>
    <div className='absolute inset-y-0 left-1/2'>
      {BALLOONS.slice(0, sentCount).map((balloon) => (
        <IcebreakerFloatingReaction key={balloon.id} reaction={balloon} onDone={keepLanded} />
      ))}
    </div>
  </div>
)

export default DemoIcebreakerBalloons
