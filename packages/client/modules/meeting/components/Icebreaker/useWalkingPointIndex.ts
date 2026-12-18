import {useEffect, useState} from 'react'

const STEP_MS = 14

// a marker walks along the line to its new spot, one point at a time, but follows a drag at once
const useWalkingPointIndex = (targetIdx: number, isInstant: boolean) => {
  const [pointIdx, setPointIdx] = useState(targetIdx)
  useEffect(() => {
    if (pointIdx === targetIdx) return
    if (isInstant) {
      setPointIdx(targetIdx)
      return
    }
    const timer = setTimeout(() => setPointIdx((idx) => idx + Math.sign(targetIdx - idx)), STEP_MS)
    return () => clearTimeout(timer)
  }, [pointIdx, targetIdx, isInstant])
  return isInstant ? targetIdx : pointIdx
}

export default useWalkingPointIndex
