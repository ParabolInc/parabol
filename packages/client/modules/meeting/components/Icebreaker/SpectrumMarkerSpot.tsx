import type {KeyboardEvent} from 'react'
import type {SpectrumMarker} from './SpectrumMarker'
import SpectrumToken from './SpectrumToken'
import {SCENE_WIDTH, type SpectrumScene} from './spectrumScenes'
import useWalkingPointIndex from './useWalkingPointIndex'

const KEY_STEP = 5

const describePosition = (position: number, [start, end]: [string, string]) => {
  if (position < 0.15) return start
  if (position > 0.85) return end
  if (position < 0.45) return `Closer to ${start.toLowerCase()}`
  if (position > 0.55) return `Closer to ${end.toLowerCase()}`
  return 'In the middle'
}

interface Props {
  scene: SpectrumScene
  marker: SpectrumMarker
  ends: [string, string]
  isViewer: boolean
  onPick?: (position: number) => void
}

const SpectrumMarkerSpot = ({scene, marker, ends, isViewer, onPick}: Props) => {
  const lastIdx = scene.points.length - 1
  const {pointIdx} = useWalkingPointIndex(Math.round(marker.position * lastIdx))
  const [x = 0, y = 0] = scene.points[pointIdx] ?? []
  const onKeyDown = (e: KeyboardEvent) => {
    const step = ['ArrowRight', 'ArrowUp'].includes(e.key)
      ? KEY_STEP
      : ['ArrowLeft', 'ArrowDown'].includes(e.key)
        ? -KEY_STEP
        : 0
    if (!step || !onPick) return
    e.preventDefault()
    onPick(Math.min(lastIdx, Math.max(0, Math.round(marker.position * lastIdx) + step)) / lastIdx)
  }
  const sliderProps = onPick
    ? {
        role: 'slider',
        tabIndex: 0,
        'aria-label': `Your spot, from ${ends[0]} to ${ends[1]}`,
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': Math.round(marker.position * 100),
        'aria-valuetext': describePosition(marker.position, ends),
        onKeyDown
      }
    : {title: `${marker.preferredName}: ${describePosition(marker.position, ends)}`}
  return (
    <div
      {...sliderProps}
      className='-translate-x-1/2 -translate-y-full absolute rounded-full focus-visible:outline-2 focus-visible:outline-accent'
      style={{left: `${(x / SCENE_WIDTH) * 100}%`, top: `${(y / scene.height) * 100}%`}}
    >
      <SpectrumToken
        userId={marker.userId}
        preferredName={marker.preferredName}
        picture={marker.picture}
        isFaint={marker.isFaint}
        isViewer={isViewer}
      />
    </div>
  )
}

export default SpectrumMarkerSpot
