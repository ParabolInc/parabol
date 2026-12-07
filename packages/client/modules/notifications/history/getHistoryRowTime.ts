import {format, startOfDay, startOfYear} from 'date-fns'
import relativeDate from '../../../utils/date/relativeDate'

interface HistoryRowTimeOptions {
  isAlwaysAbsolute?: boolean
}

const getHistoryRowTime = (createdAt: string, now: number, options: HistoryRowTimeOptions = {}) => {
  const createdDate = new Date(createdAt)
  if (createdDate >= startOfDay(now) && !options.isAlwaysAbsolute) {
    return relativeDate(createdAt, {now: new Date(now)})
  }
  return format(createdDate, createdDate < startOfYear(now) ? 'MMM d, yyyy' : 'MMM d')
}

export default getHistoryRowTime
