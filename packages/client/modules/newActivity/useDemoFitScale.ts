import {type RefObject, useState} from 'react'
import useResizeObserver from '../../hooks/useResizeObserver'

// A board shorter than the height a scene needs shows the whole scene smaller. The scene is laid out
// at the size that fits once scaled down, which transforms leave alone in every browser
const useDemoFitScale = (sceneRef: RefObject<HTMLDivElement | null>, sceneHeightPx: number) => {
  const [scale, setScale] = useState(1)
  useResizeObserver((entries) => {
    const height = entries[0]?.contentRect.height
    if (height) setScale(Math.min(1, height / sceneHeightPx))
  }, sceneRef)
  const fitStyle = {
    width: `${100 / scale}%`,
    height: `${100 / scale}%`,
    transform: `scale(${scale})`
  }
  return {scale, fitStyle}
}

export default useDemoFitScale
