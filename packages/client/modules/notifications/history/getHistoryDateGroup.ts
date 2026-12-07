import {months} from '../../../utils/makeDateString'

const getHistoryDateGroup = (createdAt: string, now: number) => {
  const createdAtMs = new Date(createdAt).getTime()
  const nowDate = new Date(now)
  const year = nowDate.getFullYear()
  const month = nowDate.getMonth()
  const day = nowDate.getDate()
  if (createdAtMs >= new Date(year, month, day).getTime()) return 'Today'
  if (createdAtMs >= new Date(year, month, day - 7).getTime()) return 'Last 7 days'
  const monthName = months[month]
  return createdAtMs >= new Date(year, month, 1).getTime()
    ? `Earlier in ${monthName}`
    : `Before ${monthName}`
}

export default getHistoryDateGroup
