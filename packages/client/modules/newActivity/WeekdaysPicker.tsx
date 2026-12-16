import * as Popover from '@radix-ui/react-popover'
import {useState} from 'react'
import {cn} from '../../ui/cn'
import {KeyboardArrowDown} from '../../ui/icons'
import {ALL_DAYS} from '../../utils/humanReadableRecurrenceRule'
import {CALENDAR_INLINE_PICK_CLASS, CALENDAR_POPOVER_CLASS} from './meetingCalendarLayout'

interface Props {
  weekdays: readonly number[]
  onCommit: (weekdays: number[]) => void
}

export const describeWeekdays = (weekdays: readonly number[]) => {
  const days = ALL_DAYS.filter(({intVal}) => weekdays.includes(intVal))
  if (days.length === 1) return days[0]!.name
  if (days.length === 7) return 'every day'
  if (days.length === 5 && days.every(({isWeekday}) => isWeekday)) return 'weekdays'
  return days.map(({shortName}) => shortName).join(', ')
}

// any days of the week; the change is saved when the list closes, not with every tick
const WeekdaysPicker = ({weekdays, onCommit}: Props) => {
  const [draft, setDraft] = useState<number[] | null>(null)
  const shownDays = draft ?? weekdays
  const close = () => {
    const nextDays = draft && [...draft].sort()
    if (nextDays && nextDays.length > 0 && nextDays.join() !== [...weekdays].sort().join()) {
      onCommit(nextDays)
    }
    setDraft(null)
  }
  return (
    <Popover.Root onOpenChange={(isOpen) => (isOpen ? setDraft([...weekdays]) : close())}>
      <Popover.Trigger asChild>
        <button type='button' aria-label='Days it meets' className={CALENDAR_INLINE_PICK_CLASS}>
          {describeWeekdays(shownDays)}
          <KeyboardArrowDown className='size-4 shrink-0 text-fg-secondary' />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side='bottom'
          align='start'
          sideOffset={4}
          collisionPadding={16}
          className={cn(CALENDAR_POPOVER_CLASS, 'flex gap-1 p-2')}
        >
          {ALL_DAYS.map(({intVal, name, abbreviation}) => {
            const isOn = shownDays.includes(intVal)
            return (
              <button
                key={intVal}
                type='button'
                aria-label={name}
                aria-pressed={isOn}
                onClick={() =>
                  setDraft(
                    isOn ? shownDays.filter((day) => day !== intVal) : [...shownDays, intVal]
                  )
                }
                className={cn(
                  'size-9 cursor-pointer rounded-md border p-0 font-semibold text-sm',
                  isOn
                    ? 'border-grape-600 bg-grape-600 text-white'
                    : 'border-hairline-strong bg-transparent text-fg-secondary hover:bg-surface-hover'
                )}
              >
                {abbreviation}
              </button>
            )
          })}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export default WeekdaysPicker
