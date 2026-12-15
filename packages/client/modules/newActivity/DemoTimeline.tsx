import {cn} from '../../ui/cn'
import {type DemoPhase, sumDurations} from './demoPhases'

interface Props {
  phases: readonly DemoPhase[]
  phaseIndex: number
  step: number
  isPlaying: boolean
  // the meeting type's colour, which the played part takes
  className: string
}

// the recording's progress along the board's bottom edge, one segment over each phase below it
const DemoTimeline = ({phases, phaseIndex, step, isPlaying, className}: Props) => (
  <div className={cn('absolute inset-x-0 bottom-0 z-40 flex h-1.5 gap-1.5', className)}>
    {phases.map((phase, idx) => {
      const played =
        idx < phaseIndex
          ? 1
          : idx > phaseIndex
            ? 0
            : sumDurations(phase.stepDurations.slice(0, step + 1)) /
              Math.max(sumDurations(phase.stepDurations), 1)
      return (
        <span key={phase.key} className='relative flex-1 bg-current/20'>
          <span
            className='absolute inset-y-0 left-0 bg-current transition-[width] ease-linear'
            style={{
              width: `${played * 100}%`,
              transitionDuration:
                idx === phaseIndex && isPlaying ? `${phase.stepDurations[step] ?? 0}ms` : '0ms'
            }}
          />
        </span>
      )
    })}
  </div>
)

export default DemoTimeline
