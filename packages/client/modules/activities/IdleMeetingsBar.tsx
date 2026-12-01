import {useEffect, useRef} from 'react'
import {Checkbox} from '../../ui/Checkbox/Checkbox'
import {cn} from '../../ui/cn'
import type {IdleBarCopy} from './getIdleBarCopy'
import type {IdleConfirmCopy} from './getIdleConfirmCopy'
import getPickCheckedState from './getPickCheckedState'
import IdleMeetingsBarPicks from './IdleMeetingsBarPicks'
import IdleMeetingsConfirm from './IdleMeetingsConfirm'
import type {IdleEndStep} from './useEndIdleMeetings'

interface Props {
  step: IdleEndStep
  copy: IdleBarCopy
  confirmCopy: IdleConfirmCopy
  endingLabel: string
  pickedCount: number
  totalCount: number
  isDefault: boolean
  isRereading: boolean
  onSetAllPicked: (isPicked: boolean) => void
  onReset: () => void
  onAsk: () => void
  onCancel: () => void
  onConfirm: () => void
}

const IdleMeetingsBar = (props: Props) => {
  const {step, copy, confirmCopy, endingLabel, pickedCount, totalCount, isDefault, isRereading} =
    props
  const {onSetAllPicked, onReset, onAsk, onCancel, onConfirm} = props
  const selectAllRef = useRef<HTMLButtonElement>(null)
  const statusRef = useRef<HTMLDivElement>(null)
  const endButtonRef = useRef<HTMLButtonElement>(null)
  const previousStepRef = useRef(step)

  useEffect(() => {
    const previousStep = previousStepRef.current
    previousStepRef.current = step
    if (previousStep !== 'asking') return
    if (step === 'ending') statusRef.current?.focus()
    if (step === 'reviewing') (pickedCount === 0 ? selectAllRef : endButtonRef).current?.focus()
  }, [step, pickedCount])

  const isReviewing = step === 'reviewing'
  return (
    <div
      className={cn(
        'sticky top-0 z-3 mx-3 mt-4 mb-2 flex flex-wrap items-center gap-3 rounded-lg bg-surface-app py-2.5 pr-3 pl-4 shadow-[inset_0_0_0_1px_var(--color-hairline-strong)]',
        step === 'asking' && 'shadow-[inset_0_0_0_1px_var(--color-accent)]'
      )}
    >
      {isReviewing && (
        <Checkbox
          ref={selectAllRef}
          checked={getPickCheckedState(pickedCount, totalCount)}
          onCheckedChange={(checked) => onSetAllPicked(checked === true)}
          aria-label={`Select all ${totalCount}`}
        />
      )}
      <div
        ref={statusRef}
        role='status'
        tabIndex={-1}
        className={cn(
          'flex min-w-0 flex-col outline-none empty:sr-only',
          step === 'ending' && 'min-h-10 justify-center'
        )}
      >
        {step !== 'asking' && (
          <span className='font-semibold text-fg-primary text-sm leading-5'>
            {isReviewing ? copy.selectedLabel : endingLabel}
          </span>
        )}
        {isReviewing && <span className='text-fg-secondary text-xs leading-4'>{copy.hint}</span>}
      </div>
      {isReviewing && (
        <IdleMeetingsBarPicks
          copy={copy}
          pickedCount={pickedCount}
          isDefault={isDefault}
          endButtonRef={endButtonRef}
          onReset={() => {
            onReset()
            selectAllRef.current?.focus()
          }}
          onAsk={onAsk}
        />
      )}
      {step === 'asking' && (
        <IdleMeetingsConfirm
          confirmCopy={confirmCopy}
          isRereading={isRereading}
          onCancel={onCancel}
          onConfirm={onConfirm}
        />
      )}
    </div>
  )
}

export default IdleMeetingsBar
