import type {RefObject} from 'react'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import type {IdleBarCopy} from './getIdleBarCopy'

interface Props {
  copy: IdleBarCopy
  pickedCount: number
  isDefault: boolean
  endButtonRef: RefObject<HTMLButtonElement | null>
  onReset: () => void
  onAsk: () => void
}

const IdleMeetingsBarPicks = (props: Props) => {
  const {copy, pickedCount, isDefault, endButtonRef, onReset, onAsk} = props
  return (
    <>
      {!isDefault && (
        <Button
          variant='link'
          onClick={onReset}
          className={cn(
            'h-auto p-0 font-semibold text-[13px] text-accent-strong',
            focusOutlineClassName
          )}
        >
          {copy.resetLabel}
        </Button>
      )}
      <Button
        ref={endButtonRef}
        variant='dialogPrimary'
        size='md'
        disabled={pickedCount === 0}
        onClick={onAsk}
        className={cn('ml-auto', focusOutlineClassName)}
      >
        {copy.endLabel}
      </Button>
    </>
  )
}

export default IdleMeetingsBarPicks
