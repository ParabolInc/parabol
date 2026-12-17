import type {DemoBoard_template$key} from '../../__generated__/DemoBoard_template.graphql'
import DemoBoard from './DemoBoard'
import DemoMeetingBar from './DemoMeetingBar'
import DemoPlayerControl from './DemoPlayerControl'
import DemoTimeline from './DemoTimeline'
import type {DemoPhase} from './demoPhases'
import type useDemoPlayback from './useDemoPlayback'

interface Props {
  templateRef: DemoBoard_template$key | null
  phases: readonly DemoPhase[]
  playback: ReturnType<typeof useDemoPlayback>
  // the meeting type's colour, for the timeline
  ink: string
}

// the example as a recorded meeting: its top bar, the phase playing, and the player laid over it
const DemoStage = ({templateRef, phases, playback, ink}: Props) => {
  const {phaseIndex, step, isPlaying, isAtEnd, isReducedMotion, togglePlaying} = playback
  const phase = phases[phaseIndex]
  return (
    <div className='absolute inset-0 flex flex-col'>
      <DemoMeetingBar title={phase?.label} description={phase?.description} />
      <div className='relative min-h-0 flex-1'>
        <DemoBoard templateRef={templateRef} phase={phase} step={step} />
        {!isReducedMotion && (
          <>
            <DemoPlayerControl
              phases={phases}
              phaseIndex={phaseIndex}
              step={step}
              isPlaying={isPlaying}
              isAtEnd={isAtEnd}
              onToggle={togglePlaying}
            />
            <DemoTimeline
              phases={phases}
              phaseIndex={phaseIndex}
              step={step}
              isPlaying={isPlaying}
              className={ink}
            />
          </>
        )}
      </div>
    </div>
  )
}

export default DemoStage
