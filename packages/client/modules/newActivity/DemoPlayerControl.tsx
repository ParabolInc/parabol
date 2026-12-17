import {Pause, PlayArrow, Replay} from '../../ui/icons'
import {type DemoPhase, sumDurations} from './demoPhases'
import useDemoStepClock from './useDemoStepClock'

interface Props {
  phases: readonly DemoPhase[]
  phaseIndex: number
  step: number
  isPlaying: boolean
  isAtEnd: boolean
  onToggle: () => void
}

const formatTime = (ms: number) => {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

// the example plays like a recording: this pauses, plays and replays it, and says how far along it is
const DemoPlayerControl = (props: Props) => {
  const {phases, phaseIndex, step, isPlaying, isAtEnd, onToggle} = props
  const phase = phases[phaseIndex]
  const totalMs = sumDurations(phases.flatMap(({stepDurations}) => stepDurations))
  const beforeStepMs =
    sumDurations(phases.slice(0, phaseIndex).flatMap(({stepDurations}) => stepDurations)) +
    sumDurations(phase?.stepDurations.slice(0, step) ?? [])
  const intoStepMs = useDemoStepClock(
    `${phase?.key}:${step}`,
    isPlaying,
    phase?.stepDurations[step] ?? 0
  )
  const elapsedMs = isAtEnd && !isPlaying ? totalMs : beforeStepMs + intoStepMs
  const label = isPlaying
    ? 'Pause the example'
    : isAtEnd
      ? 'Replay the example'
      : 'Play the example'
  const Icon = isPlaying ? Pause : isAtEnd ? Replay : PlayArrow
  return (
    <button
      type='button'
      aria-label={label}
      onClick={onToggle}
      className='absolute bottom-5 left-4 z-40 flex cursor-pointer items-center gap-2 rounded-md border-0 bg-grape-900/85 py-1.5 pr-3 pl-2 font-semibold text-sm text-white tabular-nums hover:bg-grape-900 dark:bg-white/20 dark:hover:bg-white/30'
    >
      <Icon className='text-lg' />
      {formatTime(elapsedMs)} / {formatTime(totalMs)}
    </button>
  )
}

export default DemoPlayerControl
