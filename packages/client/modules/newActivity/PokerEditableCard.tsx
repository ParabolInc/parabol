import type {KeyboardEvent, PointerEvent} from 'react'
import type {ScaleValuePalettePicker_scale$key} from '../../__generated__/ScaleValuePalettePicker_scale.graphql'
import {cn} from '../../ui/cn'
import {Close, DragIndicator} from '../../ui/icons'
import DemoPokerCard from './DemoPokerCard'
import PokerCardColorButton from './PokerCardColorButton'
import PokerCardLabelField from './PokerCardLabelField'

interface DragHandleProps {
  onPointerDown: (e: PointerEvent<HTMLElement>) => void
  onPointerMove: (e: PointerEvent<HTMLElement>) => void
  onPointerUp: () => void
  onPointerCancel: () => void
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void
}

interface Props {
  scaleRef: ScaleValuePalettePicker_scale$key
  scaleId: string
  label: string
  color: string
  takenLabels: readonly string[]
  transform: string
  isDragged: boolean
  // ? and Pass keep their label and their place at the end, and every scale has them
  isSpecial: boolean
  dragHandleProps: DragHandleProps
  onRemove: () => void
}

const controlClassName =
  'flex size-5 cursor-pointer items-center justify-center rounded-md border-0 bg-white/85 p-0 text-slate-700 hover:bg-white'

// The fan shows only a strip down each card's left side, so its controls stack under the label.
// The card being renamed or recolored comes to the front so its field and menu aren't covered
const PokerEditableCard = (props: Props) => {
  const {scaleRef, scaleId, label, color, takenLabels, transform, isDragged, isSpecial} = props
  const {dragHandleProps, onRemove} = props
  return (
    <div
      className={cn(
        'absolute h-[175px] w-[125px] transition-transform duration-300 ease-[cubic-bezier(0,0,.2,1)] has-[[data-state=open]]:z-10 has-[input]:z-10 motion-reduce:transition-none',
        isDragged && 'z-20 transition-none'
      )}
      style={{transform}}
    >
      <DemoPokerCard
        label={label}
        color={color}
        topCorner={
          isSpecial ? undefined : (
            <PokerCardLabelField
              scaleId={scaleId}
              label={label}
              color={color}
              takenLabels={takenLabels}
            />
          )
        }
      />
      <div className='absolute top-8 left-1.5 flex flex-col gap-0.5'>
        {isSpecial ? (
          <span className='size-5' />
        ) : (
          <button
            type='button'
            aria-label={`Move the ${label} card`}
            data-drag-label={label}
            {...dragHandleProps}
            className={cn(controlClassName, 'cursor-grab touch-none active:cursor-grabbing')}
          >
            <DragIndicator className='text-sm' />
          </button>
        )}
        <PokerCardColorButton scaleRef={scaleRef} label={label} color={color} />
        {!isSpecial && (
          <button
            type='button'
            aria-label={`Remove the ${label} card`}
            onClick={onRemove}
            className={controlClassName}
          >
            <Close className='text-sm' />
          </button>
        )}
      </div>
    </div>
  )
}

export default PokerEditableCard
