import {useReducedMotion} from 'motion/react'
import {useEffect, useState} from 'react'
import type {DemoPhase, DemoPhaseKey} from './demoPhases'

interface DemoPosition {
  phaseKey: DemoPhaseKey | undefined
  step: number
}

interface PlaybackOptions {
  restartKey: string
  showKey?: string
  showPhaseKey?: DemoPhaseKey
  isCovered?: boolean
}

const lastStepOf = (phase: DemoPhase | undefined) =>
  Math.max((phase?.stepDurations.length ?? 1) - 1, 0)

// Plays each phase's steps in turn and stops at the end of the last phase. Clicking a phase plays
// from its start. Under reduced motion nothing plays: each phase shows its finished step. The
// position follows the phase's key, so a phase toggled in or out leaves the one playing in place.
// A new restartKey plays from the first phase. A new showKey pauses at the start of showPhaseKey,
// so a new template shows what it changes. While something covers the demo it holds its step
const useDemoPlayback = (phases: readonly DemoPhase[], options: PlaybackOptions) => {
  const {restartKey, showKey, showPhaseKey, isCovered = false} = options
  const isReducedMotion = !!useReducedMotion()
  const startOf = (phase: DemoPhase | undefined): DemoPosition => ({
    phaseKey: phase?.key,
    step: isReducedMotion ? lastStepOf(phase) : 0
  })
  const [position, setPosition] = useState<DemoPosition>(() => startOf(phases[0]))
  const [isPlaying, setIsPlaying] = useState(!isReducedMotion)
  const [playedKeys, setPlayedKeys] = useState({restartKey, showKey})
  if (playedKeys.restartKey !== restartKey || playedKeys.showKey !== showKey) {
    const shownPhase =
      playedKeys.restartKey === restartKey
        ? phases.find(({key}) => key === showPhaseKey)
        : undefined
    setPlayedKeys({restartKey, showKey})
    setPosition(startOf(shownPhase ?? phases[0]))
    setIsPlaying(!shownPhase && !isReducedMotion)
  }
  const shownIndex = phases.findIndex(({key}) => key === position.phaseKey)
  const phaseIndex = Math.max(shownIndex, 0)
  const phase = phases[phaseIndex]
  const step = shownIndex === -1 ? startOf(phase).step : Math.min(position.step, lastStepOf(phase))
  const isAtEnd = phaseIndex === phases.length - 1 && step === lastStepOf(phase)

  useEffect(() => {
    if (!isPlaying || isCovered || !phase) return
    const timer = setTimeout(() => {
      const nextPhase = phases[phaseIndex + 1]
      if (step < lastStepOf(phase)) setPosition({phaseKey: phase.key, step: step + 1})
      else if (nextPhase) setPosition({phaseKey: nextPhase.key, step: 0})
      else setIsPlaying(false)
    }, phase.stepDurations[step] ?? 0)
    return () => clearTimeout(timer)
  }, [isPlaying, isCovered, phase, phaseIndex, step, phases])

  const selectPhase = (selectedIndex: number) => {
    setPosition(startOf(phases[selectedIndex]))
    setIsPlaying(!isReducedMotion)
  }
  const togglePlaying = () => {
    if (isReducedMotion) return
    if (!isPlaying && isAtEnd) setPosition(startOf(phases[0]))
    setIsPlaying(!isPlaying)
  }
  return {phaseIndex, step, isPlaying, isAtEnd, isReducedMotion, selectPhase, togglePlaying}
}

export default useDemoPlayback
