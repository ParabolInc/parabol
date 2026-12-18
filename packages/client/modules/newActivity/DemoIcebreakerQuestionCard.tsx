import DemoIcebreakerFacilitatorBar from './DemoIcebreakerFacilitatorBar'
import {DEMO_ICEBREAKER} from './demoIcebreakerSampleData'

interface Props {
  canEdit: boolean
}

const DemoIcebreakerQuestionCard = ({canEdit}: Props) => (
  <div className='w-full rounded-lg border border-hairline bg-surface-card p-5 shadow-sm'>
    <DemoIcebreakerFacilitatorBar canEdit={canEdit} />
    <p className='m-0 mt-2 font-semibold text-2xl text-fg-primary leading-snug'>
      {DEMO_ICEBREAKER.question}
    </p>
  </div>
)

export default DemoIcebreakerQuestionCard
