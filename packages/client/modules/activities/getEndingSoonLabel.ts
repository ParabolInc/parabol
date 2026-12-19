import dayjs from 'dayjs'
import getDaysUntilEnd, {FINAL_WEEK_DAYS} from './getDaysUntilEnd'

const getEndingSoonLabel = (autoEndsAt: Date | null, now: Date): string | null => {
  if (!autoEndsAt) return null
  const daysUntilEnd = getDaysUntilEnd(autoEndsAt, now)
  if (daysUntilEnd < 0) return 'Ends soon'
  if (daysUntilEnd === 0) return 'Ends today'
  if (daysUntilEnd === 1) return 'Ends tomorrow'
  if (daysUntilEnd <= FINAL_WEEK_DAYS) return `Ends in ${daysUntilEnd} days`
  return `Ends ${dayjs(autoEndsAt).format('MMM D')}`
}

export default getEndingSoonLabel
