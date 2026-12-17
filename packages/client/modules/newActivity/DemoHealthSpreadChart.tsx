import {MIN_RESPONDENTS_FOR_DETAILS} from '../../shared/utils/teamHealthAnonymity'
import {cn} from '../../ui/cn'

interface Props {
  // how many answers gave each score from 1 to 5
  distribution: readonly number[]
  isHidden: boolean
}

const BAR_COLORS = [
  'bg-tomato-400',
  'bg-gold-400',
  'bg-slate-300 dark:bg-slate-600',
  'bg-jade-300',
  'bg-jade-500'
] as const
// production's withheld spread shows this made-up one under its blur
const HIDDEN_SPREAD_PLACEHOLDER = [1, 2, 3, 2, 1]

// production's TeamHealthDistributionChart, drawn without chart.js
const DemoHealthSpreadChart = ({distribution, isHidden}: Props) => {
  const shownDistribution = isHidden ? HIDDEN_SPREAD_PLACEHOLDER : distribution
  const tallestCount = Math.max(...shownDistribution, 1)
  return (
    <div className='relative mt-2'>
      <div
        className={cn(
          'flex h-20 items-end transition-[filter] duration-500',
          isHidden && 'pointer-events-none select-none blur-sm'
        )}
      >
        {BAR_COLORS.map((barColor, idx) => (
          <span key={barColor} className='flex h-full flex-1 items-end justify-center'>
            <span
              className={cn(
                'w-[63%] rounded transition-[height] duration-1000 ease-out motion-reduce:transition-none',
                barColor
              )}
              style={{height: `${((shownDistribution[idx] ?? 0) / tallestCount) * 100}%`}}
            />
          </span>
        ))}
      </div>
      <div
        className={cn(
          'absolute inset-0 flex items-center justify-center px-4 transition-opacity',
          !isHidden && 'opacity-0'
        )}
      >
        <span className='rounded-md border border-hairline bg-surface-raised px-3 py-1.5 text-center font-semibold text-fg-secondary text-xs shadow-card'>
          Details unlock at {MIN_RESPONDENTS_FOR_DETAILS} votes
        </span>
      </div>
    </div>
  )
}

export default DemoHealthSpreadChart
