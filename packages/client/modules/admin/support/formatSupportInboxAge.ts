import {DAY, HOUR, MIN} from '~/utils/date/relativeDate'

const formatSupportInboxAge = (date: string | Date, now: Date) => {
  const sentAt = new Date(date)
  const elapsedMs = now.getTime() - sentAt.getTime()
  if (elapsedMs < MIN) return 'now'
  if (elapsedMs < HOUR) return `${Math.floor(elapsedMs / MIN)}m`
  if (elapsedMs < DAY) return `${Math.floor(elapsedMs / HOUR)}h`
  if (elapsedMs < 7 * DAY) return sentAt.toLocaleDateString('en-US', {weekday: 'short'})
  const isThisYear = sentAt.getFullYear() === now.getFullYear()
  return sentAt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(isThisYear ? {} : {year: 'numeric'})
  })
}

export default formatSupportInboxAge
