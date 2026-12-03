import type {RefObject} from 'react'
import {Button} from '../../ui/Button/Button'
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
          className='h-auto p-0 font-semibold text-[13px] text-accent-strong focus-visible:outline-2 focus-visible:outline-accent-strong focus-visible:outline-solid focus-visible:outline-offset-2'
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
        className='ml-auto focus-visible:outline-2 focus-visible:outline-accent-strong focus-visible:outline-solid focus-visible:outline-offset-2'
      >
        {copy.endLabel}
      </Button>
    </>
  )
}

export default IdleMeetingsBarPicks
