import formatMonthDay from '../../../utils/date/formatMonthDay'
import relativeDate from '../../../utils/date/relativeDate'

interface Options {
  isAlwaysAbsolute?: boolean
}

const getHistoryRowTime = (createdAt: string, now: number, options: Options = {}) => {
  const created = new Date(createdAt)
  const current = new Date(now)
  const startOfToday = new Date(current.getFullYear(), current.getMonth(), current.getDate())
  if (created >= startOfToday && !options.isAlwaysAbsolute) {
    return relativeDate(createdAt, {now: current})
  }
  const monthDay = formatMonthDay(created)
  const createdYear = created.getFullYear()
  return createdYear < current.getFullYear() ? `${monthDay}, ${createdYear}` : monthDay
}

export default getHistoryRowTime
