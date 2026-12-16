import {cn} from '../../ui/cn'
import {KeyboardArrowDown} from '../../ui/icons'
import {Select} from '../../ui/Select/Select'
import {SelectContent} from '../../ui/Select/SelectContent'
import {SelectItem} from '../../ui/Select/SelectItem'
import {SelectTrigger} from '../../ui/Select/SelectTrigger'
import {SelectValue} from '../../ui/Select/SelectValue'

export interface CalendarInlineOption {
  value: string
  label: string
}

interface Props {
  label: string
  value: string
  options: readonly CalendarInlineOption[]
  onChange: (value: string) => void
  // the button takes its font from what it sits in, so weight and size go on its text. Radix's
  // value drops a className, so the text is a span of ours passed through asChild
  textClassName?: string
}

const CalendarInlineSelect = ({label, value, options, onChange, textClassName}: Props) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger asChild aria-label={label}>
      <button
        type='button'
        className='-mx-1 inline-flex min-w-0 max-w-full cursor-pointer items-center gap-0.5 rounded-sm border-0 bg-transparent px-1 text-left text-inherit outline-hidden [font:inherit] hover:bg-surface-hover focus-visible:bg-surface-hover data-[state=open]:bg-surface-hover'
      >
        <SelectValue asChild>
          <span className={cn('min-w-0 truncate', textClassName)}>
            {options.find((option) => option.value === value)?.label}
          </span>
        </SelectValue>
        <KeyboardArrowDown className='size-4 shrink-0 text-fg-secondary' />
      </button>
    </SelectTrigger>
    <SelectContent position='popper' align='start' className='max-w-80'>
      {options.map((option) => (
        <SelectItem key={option.value} value={option.value}>
          {option.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
)

export default CalendarInlineSelect
