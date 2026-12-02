import formatSupportMessageTime from './formatSupportMessageTime'

const getDayLabel = (sentAt: Date, now: Date) => {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (sentAt.toDateString() === now.toDateString()) return 'Today'
  if (sentAt.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return sentAt.toLocaleDateString('en-US', {month: 'short', day: 'numeric'})
}

const groupSupportMessagesByDay = <T extends {createdAt: string}>(
  messages: readonly T[],
  now: Date
) => {
  const days: {label: string; messages: T[]}[] = []
  let currentDay = ''
  let currentDayMessages: T[] = []
  for (const message of messages) {
    const sentAt = new Date(message.createdAt)
    const day = sentAt.toDateString()
    if (day !== currentDay) {
      currentDay = day
      currentDayMessages = []
      days.push({
        label: `${getDayLabel(sentAt, now)} ${formatSupportMessageTime(message.createdAt)}`,
        messages: currentDayMessages
      })
    }
    currentDayMessages.push(message)
  }
  return days
}

export default groupSupportMessagesByDay
