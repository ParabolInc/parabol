import {AnimatePresence, motion} from 'motion/react'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {cn} from '../../ui/cn'
import {Pause, PlayArrow} from '../../ui/icons'
import type {DemoPhase} from './demoPhases'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  type: MeetingTypeEnum
  phases: readonly DemoPhase[]
  phaseIndex: number
  step: number
  isPlaying: boolean
  isReducedMotion: boolean
  onSelectPhase: (phaseIndex: number) => void
  onTogglePlaying: () => void
}

// The meeting's phases in order with what each does. The playing one fills as it plays
const DemoPhaseStrip = (props: Props) => {
  const {type, phases, phaseIndex, step, isPlaying, isReducedMotion} = props
  const {onSelectPhase, onTogglePlaying} = props
  const {tint, ink} = MEETING_TYPE_INFO[type]
  return (
    <div className='flex shrink-0 items-stretch gap-2'>
      {!isReducedMotion && (
        <button
          type='button'
          aria-label={isPlaying ? 'Pause the example' : 'Play the example'}
          onClick={onTogglePlaying}
          className='flex size-10 shrink-0 cursor-pointer items-center justify-center self-center rounded-md border border-hairline-strong bg-surface-card text-fg-secondary hover:bg-surface-hover'
        >
          {isPlaying ? <Pause className='text-xl' /> : <PlayArrow className='text-xl' />}
        </button>
      )}
      <div className='flex min-w-0 flex-1 gap-1.5'>
        <AnimatePresence initial={false}>
          {phases.map((phase, idx) => {
            const isShown = idx === phaseIndex
            const stepCount = phase.stepDurations.length
            const stepDuration = phase.stepDurations[step] ?? 0
            return (
              <motion.button
                key={phase.key}
                type='button'
                layout={!isReducedMotion}
                initial={{opacity: 0, scale: 0.9}}
                animate={{opacity: 1, scale: 1}}
                exit={{opacity: 0, scale: 0.9}}
                transition={isReducedMotion ? {duration: 0} : {duration: 0.25}}
                aria-pressed={isShown}
                onClick={() => onSelectPhase(idx)}
                className={cn(
                  'relative flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 overflow-hidden rounded-lg border border-transparent bg-transparent px-3 pt-2 pb-3 text-left text-fg-primary hover:bg-surface-hover',
                  isShown && cn('border-current', tint, ink)
                )}
              >
                <span className='font-semibold text-xs leading-4'>{phase.label}</span>
                <span className='line-clamp-2 text-fg-secondary text-xs leading-4'>
                  {phase.description}
                </span>
                {isShown && (
                  <span className='absolute inset-x-3 bottom-1.5 h-0.5 overflow-hidden rounded-full bg-current/20'>
                    <span
                      className='block h-full rounded-full bg-current transition-[width] ease-linear'
                      style={{
                        width: `${((step + 1) / stepCount) * 100}%`,
                        transitionDuration: isPlaying ? `${stepDuration}ms` : '0ms'
                      }}
                    />
                  </span>
                )}
              </motion.button>
            )
          })}
        </AnimatePresence>
      </div>
    </div>
  )
}

export default DemoPhaseStrip
