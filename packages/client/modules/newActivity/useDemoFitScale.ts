import {type RefObject, useLayoutEffect, useState} from 'react'
import useResizeObserver from '../../hooks/useResizeObserver'

// A board shorter than the height a scene needs shows the whole scene smaller. The scene is laid out
// at the size that fits once scaled down, which transforms leave alone in every browser
const useDemoFitScale = (sceneRef: RefObject<HTMLDivElement | null>, sceneHeightPx: number) => {
  const [scale, setScale] = useState(1)
  const fitHeight = (height: number | undefined) => {
    if (height) setScale(Math.min(1, height / sceneHeightPx))
  }
  // measured before the first paint too, since the observer reports a frame late
  useLayoutEffect(() => fitHeight(sceneRef.current?.clientHeight), [])
  useResizeObserver((entries) => fitHeight(entries[0]?.contentRect.height), sceneRef)
  const fitStyle = {
    width: `${100 / scale}%`,
    height: `${100 / scale}%`,
    transform: `scale(${scale})`
  }
  return {scale, fitStyle}
}

export default useDemoFitScale
