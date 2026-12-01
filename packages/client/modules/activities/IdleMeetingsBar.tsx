import {Button} from '../../ui/Button/Button'
import {Checkbox} from '../../ui/Checkbox/Checkbox'
import type {IdleBarCopy} from './getIdleBarCopy'

interface Props {
  copy: IdleBarCopy
  pickedCount: number
  totalCount: number
  isDefault: boolean
  onSetAllPicked: (isPicked: boolean) => void
  onReset: () => void
}

const getSelectAllChecked = (pickedCount: number, totalCount: number) => {
  if (pickedCount === 0) return false
  return pickedCount === totalCount ? true : 'indeterminate'
}

const IdleMeetingsBar = (props: Props) => {
  const {copy, pickedCount, totalCount, isDefault, onSetAllPicked, onReset} = props
  return (
    <div className='sticky top-0 z-3 mx-3 mt-4 mb-2 flex flex-wrap items-center gap-3 rounded-lg bg-surface-app py-2.5 pr-3 pl-4 shadow-[inset_0_0_0_1px_var(--color-hairline-strong)]'>
      <Checkbox
        checked={getSelectAllChecked(pickedCount, totalCount)}
        onCheckedChange={(checked) => onSetAllPicked(checked === true)}
        aria-label={`Select all ${totalCount}`}
      />
      <div className='flex min-w-0 flex-col'>
        <span className='font-semibold text-fg-primary text-sm leading-5'>
          {copy.selectedLabel}
        </span>
        <span className='text-fg-secondary text-xs leading-4'>{copy.hint}</span>
      </div>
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
        variant='dialogPrimary'
        size='md'
        disabled
        className='ml-auto focus-visible:outline-2 focus-visible:outline-accent-strong focus-visible:outline-solid focus-visible:outline-offset-2'
      >
        {copy.endLabel}
      </Button>
    </div>
  )
}

export default IdleMeetingsBar
