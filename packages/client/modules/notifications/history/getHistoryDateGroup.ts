import {format, startOfDay, startOfMonth, subDays} from 'date-fns'

const getHistoryDateGroup = (createdAt: string, now: number) => {
  const createdDate = new Date(createdAt)
  const startOfToday = startOfDay(now)
  if (createdDate >= startOfToday) return 'Today'
  if (createdDate >= subDays(startOfToday, 7)) return 'Last 7 days'
  const monthName = format(now, 'MMMM')
  return createdDate >= startOfMonth(now) ? `Earlier in ${monthName}` : `Before ${monthName}`
}

export default getHistoryDateGroup
