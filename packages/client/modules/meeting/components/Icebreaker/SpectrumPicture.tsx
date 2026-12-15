import type {PointerEvent} from 'react'
import {cn} from '../../../../ui/cn'
import SpectrumEnds from './SpectrumEnds'
import type {SpectrumMarker} from './SpectrumMarker'
import SpectrumMarkerSpot from './SpectrumMarkerSpot'
import {
  SCENE_WIDTH,
  SPECTRUM_SCENES,
  type SpectrumPicture as SpectrumPictureName
} from './spectrumScenes'

const THERMOMETER_BULB_X = 112

interface Props {
  picture: SpectrumPictureName
  ends: [string, string]
  markers: SpectrumMarker[]
  viewerId: string
  onPick?: (position: number) => void
}

const SpectrumPicture = ({picture, ends, markers, viewerId, onPick}: Props) => {
  const scene = SPECTRUM_SCENES[picture]
  const lastIdx = scene.points.length - 1
  const pickNearestPoint = (e: PointerEvent<HTMLDivElement>) => {
    if (!onPick) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * SCENE_WIDTH
    const y = ((e.clientY - rect.top) / rect.height) * scene.height
    const distances = scene.points.map(([px = 0, py = 0]) => (px - x) ** 2 + (py - y) ** 2)
    onPick(distances.indexOf(Math.min(...distances)) / lastIdx)
  }
  const mainMarker = markers.find(({isFaint}) => !isFaint)
  const mercuryX = mainMarker ? scene.points[Math.round(mainMarker.position * lastIdx)]?.[0] : null
  return (
    <div
      role='group'
      aria-label={`From ${ends[0] || 'one end'} to ${ends[1] || 'the other'}`}
      onPointerDown={pickNearestPoint}
      className={cn(
        '@container relative w-full select-none overflow-hidden rounded-lg border border-hairline',
        scene.height === 300 ? 'aspect-[12/5]' : 'aspect-[9/4]',
        onPick && 'cursor-pointer'
      )}
    >
      <img src={scene.image} alt='' draggable={false} className='absolute inset-0 h-full w-full' />
      {scene.hasMercury && mercuryX != null && (
        <div
          className='absolute h-[3.75%] rounded-full bg-tomato-500'
          style={{
            left: `${(THERMOMETER_BULB_X / SCENE_WIDTH) * 100}%`,
            top: `${(146 / scene.height) * 100}%`,
            width: `${(Math.max(0, mercuryX - THERMOMETER_BULB_X) / SCENE_WIDTH) * 100}%`
          }}
        />
      )}
      <SpectrumEnds scene={scene} ends={ends} />
      {markers.map((marker) => (
        <SpectrumMarkerSpot
          key={marker.userId}
          scene={scene}
          marker={marker}
          ends={ends}
          isViewer={marker.userId === viewerId}
          onPick={marker.userId === viewerId ? onPick : undefined}
        />
      ))}
    </div>
  )
}

export default SpectrumPicture
