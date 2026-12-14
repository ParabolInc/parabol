import {useEffect, useState} from 'react'

// retiring gives the highlight time to fade out instead of vanishing under the viewer's click
export type FeatureLaunchStatus = 'new' | 'retiring' | 'off'

const RETIRE_MS = 800

const useHighlightStatus = (isLive: boolean): FeatureLaunchStatus => {
  const [wasLive, setWasLive] = useState(isLive)
  const [isRetiring, setIsRetiring] = useState(false)
  if (isLive !== wasLive) {
    setWasLive(isLive)
    setIsRetiring(!isLive)
  }
  useEffect(() => {
    if (!isRetiring) return
    const timer = setTimeout(() => setIsRetiring(false), RETIRE_MS)
    return () => clearTimeout(timer)
  }, [isRetiring])
  return isLive ? 'new' : isRetiring ? 'retiring' : 'off'
}

export default useHighlightStatus
