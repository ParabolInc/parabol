import {type PointerEvent, type SyntheticEvent, useState} from 'react'
import {cn} from '../../../../ui/cn'
import type {SpectrumEnds} from './SpectrumEndWords'
import type {SpectrumMarker} from './SpectrumMarker'
import SpectrumMarkerSpot from './SpectrumMarkerSpot'
import SpectrumWords from './SpectrumWords'
import {
  SCENE_WIDTH,
  SPECTRUM_IMAGES,
  type SpectrumPicture as SpectrumPictureName,
  TRACK_POINTS
} from './spectrumScenes'

const LAST_POINT_IDX = TRACK_POINTS.length - 1
const TRACK_START_X = TRACK_POINTS[0]?.[0] ?? 0
const TRACK_END_X = TRACK_POINTS[LAST_POINT_IDX]?.[0] ?? SCENE_WIDTH

// the line runs left to right, so only how far across the pointer is says where the pin goes
// on narrower screens the drawer swipes open and shut from mousedown and touchstart, so a pin drag keeps them to itself
const keepFromDrawer = (e: SyntheticEvent) => e.stopPropagation()

const toPosition = (e: PointerEvent<HTMLDivElement>) => {
  const rect = e.currentTarget.getBoundingClientRect()
  const sceneX = ((e.clientX - rect.left) / rect.width) * SCENE_WIDTH
  const position = (sceneX - TRACK_START_X) / (TRACK_END_X - TRACK_START_X)
  return Math.round(Math.min(1, Math.max(0, position)) * LAST_POINT_IDX) / LAST_POINT_IDX
}

interface Props {
  picture: SpectrumPictureName
  ends: SpectrumEnds
  markers: SpectrumMarker[]
  viewerId: string
  onPick?: (position: number) => void
}

const SpectrumPicture = ({picture, ends, markers, viewerId, onPick}: Props) => {
  const [isDragging, setIsDragging] = useState(false)
  const startDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!onPick || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setIsDragging(true)
    onPick(toPosition(e))
  }
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    if (isDragging) onPick?.(toPosition(e))
  }
  const endDrag = () => setIsDragging(false)
  const [start, end] = ends
  return (
    <div
      role='group'
      aria-label={`From ${start.label} to ${end.label}`}
      className='@container w-full select-none overflow-hidden rounded-lg border border-hairline bg-white'
    >
      <div
        onPointerDown={startDrag}
        onPointerMove={drag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDragStart={(e) => e.preventDefault()}
        onMouseDown={onPick ? keepFromDrawer : undefined}
        onTouchStart={onPick ? keepFromDrawer : undefined}
        className={cn(
          'relative aspect-[18/5] w-full',
          onPick && 'cursor-pointer touch-none',
          isDragging && 'cursor-grabbing'
        )}
      >
        <img
          src={SPECTRUM_IMAGES[picture]}
          alt=''
          draggable={false}
          className='pointer-events-none absolute inset-0 h-full w-full'
        />
        {markers.map((marker) => {
          const isViewer = marker.userId === viewerId
          return (
            <SpectrumMarkerSpot
              key={marker.userId}
              marker={marker}
              ends={ends}
              isViewer={isViewer}
              isDragging={isViewer && isDragging}
              onPick={isViewer ? onPick : undefined}
            />
          )
        })}
      </div>
      <SpectrumWords ends={ends} />
    </div>
  )
}

export default SpectrumPicture
