import {DEMO_HEALTH_SCORES} from './demoSampleData'

interface Props {
  categories: readonly string[]
  step: number
}

// Scores by category grow in once enough people have answered
const DemoHealthResultsScene = ({categories, step}: Props) => (
  <div className='flex h-full items-center justify-center p-8'>
    <div className='flex w-full max-w-md flex-col gap-4 rounded-xl border border-hairline bg-surface-card p-6 shadow-sm'>
      <span className='font-semibold text-sm'>Results · 5 of 5 answered</span>
      <ul className='m-0 flex list-none flex-col gap-3 p-0'>
        {categories.map((category, idx) => {
          const score = DEMO_HEALTH_SCORES[idx % DEMO_HEALTH_SCORES.length]!
          return (
            <li key={category} className='flex flex-col gap-1'>
              <div className='flex justify-between text-xs'>
                <span className='text-fg-secondary'>{category}</span>
                <span className='font-semibold'>{step >= 1 ? score.toFixed(1) : ''}</span>
              </div>
              <span className='h-2 overflow-hidden rounded-full bg-surface-well'>
                <span
                  className='block h-full rounded-full bg-rose-500 transition-[width] duration-1000 ease-out motion-reduce:transition-none'
                  style={{width: step >= 1 ? `${(score / 5) * 100}%` : '0%'}}
                />
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  </div>
)

export default DemoHealthResultsScene
