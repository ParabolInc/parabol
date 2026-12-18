import {type PointerEvent, type SyntheticEvent, useState} from 'react'
import {cn} from '../../../../ui/cn'
import type {IcebreakerSpectrum} from './icebreakerCardKinds'
import type {SpectrumMarker} from './SpectrumMarker'
import SpectrumMarkerSpot from './SpectrumMarkerSpot'
import SpectrumWords from './SpectrumWords'
import {SCENE_WIDTH, SPECTRUM_IMAGES, TRACK_POINTS} from './spectrumScenes'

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
  spectrum: IcebreakerSpectrum
  markers: SpectrumMarker[]
  viewerId: string
  onPick?: (position: number) => void
}

const SpectrumPicture = ({spectrum, markers, viewerId, onPick}: Props) => {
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
  const {start, end, artworkKey} = spectrum
  const image = SPECTRUM_IMAGES.get(artworkKey)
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
        {image ? (
          <img
            src={image}
            alt=''
            draggable={false}
            className='pointer-events-none absolute inset-0 h-full w-full'
          />
        ) : (
          <div
            aria-hidden
            className='pointer-events-none absolute inset-x-[4%] bottom-[7%] border-slate-500 border-t-2'
          />
        )}
        {markers.map((marker) => {
          const isViewer = marker.userId === viewerId
          return (
            <SpectrumMarkerSpot
              key={marker.userId}
              marker={marker}
              spectrum={spectrum}
              isViewer={isViewer}
              isDragging={isViewer && isDragging}
              onPick={isViewer ? onPick : undefined}
            />
          )
        })}
      </div>
      <SpectrumWords spectrum={spectrum} />
    </div>
  )
}

export default SpectrumPicture
