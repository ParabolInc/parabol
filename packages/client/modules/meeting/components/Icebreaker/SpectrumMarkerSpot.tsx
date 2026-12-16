import type {KeyboardEvent} from 'react'
import {cn} from '../../../../ui/cn'
import type {SpectrumEnds} from './SpectrumEndWords'
import type {SpectrumMarker} from './SpectrumMarker'
import SpectrumToken from './SpectrumToken'
import {SCENE_HEIGHT, SCENE_WIDTH, TRACK_POINTS} from './spectrumScenes'
import useWalkingPointIndex from './useWalkingPointIndex'

const KEY_STEP = 5
const LAST_POINT_IDX = TRACK_POINTS.length - 1

const describePosition = (position: number, [start, end]: SpectrumEnds) => {
  if (position < 0.15) return start.label
  if (position > 0.85) return end.label
  if (position < 0.45) return `Closer to ${start.label.toLowerCase()}`
  if (position > 0.55) return `Closer to ${end.label.toLowerCase()}`
  return 'In the middle'
}

interface Props {
  marker: SpectrumMarker
  ends: SpectrumEnds
  isViewer: boolean
  isDragging: boolean
  onPick?: (position: number) => void
}

const SpectrumMarkerSpot = ({marker, ends, isViewer, isDragging, onPick}: Props) => {
  const targetIdx = Math.round(marker.position * LAST_POINT_IDX)
  const pointIdx = useWalkingPointIndex(targetIdx, isDragging)
  const [x, y] = TRACK_POINTS[pointIdx] ?? [0, 0]
  const onKeyDown = (e: KeyboardEvent) => {
    const step = ['ArrowRight', 'ArrowUp'].includes(e.key)
      ? KEY_STEP
      : ['ArrowLeft', 'ArrowDown'].includes(e.key)
        ? -KEY_STEP
        : 0
    if (!step || !onPick) return
    e.preventDefault()
    onPick(Math.min(LAST_POINT_IDX, Math.max(0, targetIdx + step)) / LAST_POINT_IDX)
  }
  // a viewer's faint pin hasn't been placed yet; it waits in the middle so there's something to grab
  const valueText =
    isViewer && marker.isFaint ? 'Not placed yet' : describePosition(marker.position, ends)
  const sliderProps = onPick
    ? {
        role: 'slider',
        tabIndex: 0,
        'aria-label': `Your pin, from ${ends[0].label} to ${ends[1].label}`,
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': Math.round(marker.position * 100),
        'aria-valuetext': valueText,
        onKeyDown
      }
    : {title: `${marker.preferredName}: ${valueText}`}
  return (
    <div
      {...sliderProps}
      className={cn(
        '-translate-x-1/2 -translate-y-full absolute rounded-full focus-visible:outline-2 focus-visible:outline-accent',
        onPick && 'cursor-grab',
        isDragging && 'cursor-grabbing'
      )}
      style={{left: `${(x / SCENE_WIDTH) * 100}%`, top: `${(y / SCENE_HEIGHT) * 100}%`}}
    >
      <SpectrumToken
        userId={marker.userId}
        preferredName={marker.preferredName}
        picture={marker.picture}
        isFaint={marker.isFaint}
        isViewer={isViewer}
      />
      {marker.words && (
        <>
          <p
            className='pointer-events-none absolute bottom-[calc(100%+10px)] left-1/2 m-0 @md:line-clamp-3 line-clamp-2 w-max max-w-[80cqw] rounded-xs bg-slate-700 px-2 py-1 text-center font-bold text-white text-xs leading-4'
            // shifting by the pin's own share of the line keeps the tooltip inside the picture at either end
            style={{transform: `translateX(-${marker.position * 100}%)`}}
          >
            {marker.words}
          </p>
          <span
            aria-hidden
            className='-translate-x-1/2 pointer-events-none absolute bottom-[calc(100%+4px)] left-1/2 h-0 w-0 border-x-[6px] border-x-transparent border-t-[6px] border-t-slate-700'
          />
        </>
      )}
    </div>
  )
}

export default SpectrumMarkerSpot
