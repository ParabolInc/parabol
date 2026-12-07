import formatMonthDay from '../../../utils/date/formatMonthDay'
import relativeDate from '../../../utils/date/relativeDate'

interface HistoryRowTimeOptions {
  isAlwaysAbsolute?: boolean
}

const getHistoryRowTime = (createdAt: string, now: number, options: HistoryRowTimeOptions = {}) => {
  const createdDate = new Date(createdAt)
  const nowDate = new Date(now)
  const startOfToday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate())
  if (createdDate >= startOfToday && !options.isAlwaysAbsolute) {
    return relativeDate(createdAt, {now: nowDate})
  }
  const monthDay = formatMonthDay(createdDate)
  const createdYear = createdDate.getFullYear()
  return createdYear < nowDate.getFullYear() ? `${monthDay}, ${createdYear}` : monthDay
}

export default getHistoryRowTime
