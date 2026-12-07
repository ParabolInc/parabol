import {months} from '../../../utils/makeDateString'

const getHistoryDateGroup = (createdAt: string, now: number) => {
  const created = new Date(createdAt).getTime()
  const current = new Date(now)
  const year = current.getFullYear()
  const month = current.getMonth()
  const day = current.getDate()
  if (created >= new Date(year, month, day).getTime()) return 'Today'
  if (created >= new Date(year, month, day - 7).getTime()) return 'Last 7 days'
  const monthName = months[month]
  return created >= new Date(year, month, 1).getTime()
    ? `Earlier in ${monthName}`
    : `Before ${monthName}`
}

export default getHistoryDateGroup
