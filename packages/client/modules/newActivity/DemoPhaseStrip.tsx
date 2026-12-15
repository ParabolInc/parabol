import {AnimatePresence, motion} from 'motion/react'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {cn} from '../../ui/cn'
import {Close, Pause, PlayArrow} from '../../ui/icons'
import {type DemoPhase, type DemoPhaseKey, OPTIONAL_PHASE_OFF} from './demoPhases'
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
  onRemovePhase: ((phaseKey: DemoPhaseKey) => void) | undefined
}

const PHASE_GAP = 6
// a phase comes and goes by its width, so its neighbours make room from the first frame
const SHOWN = {flexGrow: 1, opacity: 1, marginLeft: 0}
const HIDDEN = {flexGrow: 0, opacity: 0, marginLeft: -PHASE_GAP}

const DemoPhaseStrip = (props: Props) => {
  const {type, phases, phaseIndex, step, isPlaying, isReducedMotion} = props
  const {onSelectPhase, onTogglePlaying, onRemovePhase} = props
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
      <div key={type} className='flex min-w-0 flex-1' style={{gap: PHASE_GAP}}>
        <AnimatePresence initial={false}>
          {phases.map((phase, idx) => {
            const isShown = idx === phaseIndex
            const stepCount = phase.stepDurations.length
            const stepDuration = phase.stepDurations[step] ?? 0
            const canRemove = !!onRemovePhase && !!OPTIONAL_PHASE_OFF[phase.key]
            return (
              <motion.div
                key={phase.key}
                initial={HIDDEN}
                animate={SHOWN}
                exit={HIDDEN}
                transition={{duration: isReducedMotion ? 0 : 0.25, ease: 'easeInOut'}}
                className='relative flex min-w-0 basis-0 overflow-hidden'
              >
                <button
                  type='button'
                  aria-pressed={isShown}
                  onClick={() => onSelectPhase(idx)}
                  className={cn(
                    'relative flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 overflow-hidden rounded-lg border border-transparent bg-transparent px-3 pt-2 pb-3 text-left text-fg-primary hover:bg-surface-hover',
                    canRemove && 'pr-8',
                    isShown &&
                      cn(
                        'border-current',
                        tint,
                        ink,
                        'dark:border-hairline-strong dark:bg-surface-raised dark:text-fg-primary'
                      )
                  )}
                >
                  <span className='truncate font-semibold text-xs leading-4'>{phase.label}</span>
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
                </button>
                {canRemove && (
                  <button
                    type='button'
                    aria-label={`Turn off ${phase.label}`}
                    onClick={() => onRemovePhase?.(phase.key)}
                    className='absolute top-1 right-1 flex size-6 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-fg-muted hover:bg-surface-hover hover:text-fg-secondary'
                  >
                    <Close className='text-base' />
                  </button>
                )}
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </div>
  )
}

export default DemoPhaseStrip
