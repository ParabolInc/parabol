import {useReducedMotion} from 'motion/react'
import {useEffect, useState} from 'react'
import type {DemoPhase, DemoPhaseKey} from './demoPhases'

interface DemoPosition {
  phaseKey: DemoPhaseKey | undefined
  step: number
}

const lastStepOf = (phase: DemoPhase | undefined) =>
  Math.max((phase?.stepDurations.length ?? 1) - 1, 0)

// Plays each phase's steps in turn and stops at the end of the last phase. Clicking a phase plays
// from its start. Under reduced motion nothing plays: each phase shows its finished step. The
// position follows the phase's key, so a phase toggled in or out leaves the one playing in place.
// While something covers the demo it holds its step, and carries on once uncovered
const useDemoPlayback = (phases: readonly DemoPhase[], restartKey: string, isCovered = false) => {
  const isReducedMotion = !!useReducedMotion()
  const startOf = (phase: DemoPhase | undefined): DemoPosition => ({
    phaseKey: phase?.key,
    step: isReducedMotion ? lastStepOf(phase) : 0
  })
  const [position, setPosition] = useState(() => startOf(phases[0]))
  const [isPlaying, setIsPlaying] = useState(!isReducedMotion)
  const [playedKey, setPlayedKey] = useState(restartKey)
  if (playedKey !== restartKey) {
    setPlayedKey(restartKey)
    setPosition(startOf(phases[0]))
    setIsPlaying(!isReducedMotion)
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
  return {phaseIndex, step, isPlaying, isReducedMotion, selectPhase, togglePlaying}
}

export default useDemoPlayback
