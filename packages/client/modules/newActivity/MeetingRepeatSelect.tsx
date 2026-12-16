import {Select} from '../../ui/Select/Select'
import {SelectContent} from '../../ui/Select/SelectContent'
import {SelectItem} from '../../ui/Select/SelectItem'
import {SelectTrigger} from '../../ui/Select/SelectTrigger'
import {SelectValue} from '../../ui/Select/SelectValue'
import {MEETING_REPEAT_LABELS, type MeetingRepeat} from './pendingMeeting'

interface Props {
  options: readonly MeetingRepeat[]
  value: MeetingRepeat
  onChange: (repeat: MeetingRepeat) => void
}

const MeetingRepeatSelect = ({options, value, onChange}: Props) => (
  <div className='flex flex-col gap-1'>
    <span className='text-fg-secondary text-xs'>Repeats</span>
    {options.length > 1 ? (
      <Select
        value={value}
        onValueChange={(nextValue) => {
          const repeat = options.find((option) => option === nextValue)
          if (repeat) onChange(repeat)
        }}
      >
        <SelectTrigger aria-label='Repeats' className='w-full'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent position='popper'>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {MEETING_REPEAT_LABELS[option]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ) : (
      <span className='text-sm'>{MEETING_REPEAT_LABELS[value]}</span>
    )}
  </div>
)

export default MeetingRepeatSelect
