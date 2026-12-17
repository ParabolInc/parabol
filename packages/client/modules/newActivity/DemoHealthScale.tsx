import {cn} from '../../ui/cn'

interface Props {
  pickedScore: number | null
}

const SCORES = [1, 2, 3, 4, 5]
const SCORE_COLORS = [
  'bg-tomato-500',
  'bg-gold-500',
  'bg-slate-600',
  'bg-jade-400',
  'bg-jade-500'
] as const

const DemoHealthScale = ({pickedScore}: Props) => (
  <div>
    <div className='flex items-center justify-center gap-2 sm:gap-4'>
      {SCORES.map((score, idx) => (
        <span
          key={score}
          className={cn(
            'flex aspect-square w-14 select-none items-center justify-center rounded-full font-semibold text-lg text-white transition-transform',
            SCORE_COLORS[idx],
            score === pickedScore
              ? 'scale-110 ring-2 ring-grape-700 ring-offset-2 ring-offset-surface-card dark:ring-grape-200'
              : 'opacity-70'
          )}
        >
          {score}
        </span>
      ))}
    </div>
    <div className='mt-2 flex justify-between text-fg-muted text-xs'>
      <span>Strongly disagree</span>
      <span>Strongly agree</span>
    </div>
  </div>
)

export default DemoHealthScale
