import {cn} from '../../ui/cn'
import Schedule from '../../ui/icons/Schedule'
import getDaysUntilEnd, {FINAL_WEEK_DAYS} from './getDaysUntilEnd'
import getEndingSoonLabel from './getEndingSoonLabel'

interface Props {
  autoEndsAt: string
}

const MeetingEndingSoonPill = (props: Props) => {
  const {autoEndsAt} = props
  const endDate = new Date(autoEndsAt)
  const now = new Date()
  const isFinalWeek = getDaysUntilEnd(endDate, now) <= FINAL_WEEK_DAYS
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[64px] px-2 py-1 font-semibold text-[11px] leading-3',
        // the plan's tinted pill measured 2.89-3.39:1 on four meeting types; slate on white instead
        isFinalWeek ? 'bg-tomato-700 text-white' : 'bg-[#fffc] text-slate-700'
      )}
    >
      <Schedule className='size-3' />
      {getEndingSoonLabel(endDate, now)}
    </span>
  )
}

export default MeetingEndingSoonPill
