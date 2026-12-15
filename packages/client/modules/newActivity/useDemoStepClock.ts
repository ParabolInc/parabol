import {useEffect, useState} from 'react'

// how far into the current step playback is, ticking while it plays; a paused step starts over
const useDemoStepClock = (stepKey: string, isPlaying: boolean, stepDuration: number) => {
  const [clock, setClock] = useState({stepKey, intoStepMs: 0})
  if (clock.stepKey !== stepKey) setClock({stepKey, intoStepMs: 0})
  useEffect(() => {
    if (!isPlaying) return
    const startedAt = performance.now()
    const timer = window.setInterval(() => {
      setClock({stepKey, intoStepMs: Math.min(performance.now() - startedAt, stepDuration)})
    }, 250)
    return () => window.clearInterval(timer)
  }, [stepKey, isPlaying, stepDuration])
  return isPlaying && clock.stepKey === stepKey ? clock.intoStepMs : 0
}

export default useDemoStepClock
