const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const formatSupportInboxAge = (date: string | Date, now: Date) => {
  const sentAt = new Date(date)
  const elapsedMs = now.getTime() - sentAt.getTime()
  if (elapsedMs < MINUTE) return 'now'
  if (elapsedMs < HOUR) return `${Math.floor(elapsedMs / MINUTE)}m`
  if (elapsedMs < DAY) return `${Math.floor(elapsedMs / HOUR)}h`
  if (elapsedMs < 7 * DAY) return sentAt.toLocaleDateString('en-US', {weekday: 'short'})
  return sentAt.toLocaleDateString('en-US', {month: 'short', day: 'numeric'})
}

export default formatSupportInboxAge
