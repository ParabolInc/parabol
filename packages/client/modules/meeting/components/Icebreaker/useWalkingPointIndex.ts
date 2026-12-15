import {useEffect, useState} from 'react'

const STEP_MS = 14

// a marker walks along the picture's path to its new spot, one point at a time
const useWalkingPointIndex = (targetIdx: number) => {
  const [pointIdx, setPointIdx] = useState(targetIdx)
  useEffect(() => {
    if (pointIdx === targetIdx) return
    const timer = setTimeout(() => setPointIdx((idx) => idx + Math.sign(targetIdx - idx)), STEP_MS)
    return () => clearTimeout(timer)
  }, [pointIdx, targetIdx])
  return {pointIdx, isWalking: pointIdx !== targetIdx}
}

export default useWalkingPointIndex
