import formatSupportDate from './formatSupportDate'
import formatSupportMessageTime from './formatSupportMessageTime'

const getDayLabel = (sentAt: Date, now: Date) => {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (sentAt.toDateString() === now.toDateString()) return 'Today'
  if (sentAt.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return formatSupportDate(sentAt, now)
}

const groupSupportMessagesByDay = <T extends {createdAt: string}>(
  messages: readonly T[],
  now: Date
) => {
  const messagesByDay: {dayKey: string; label: string; messages: T[]}[] = []
  let currentDayKey = ''
  let currentDayMessages: T[] = []
  for (const message of messages) {
    const sentAt = new Date(message.createdAt)
    const dayKey = sentAt.toDateString()
    if (dayKey !== currentDayKey) {
      currentDayKey = dayKey
      currentDayMessages = []
      messagesByDay.push({
        dayKey,
        label: `${getDayLabel(sentAt, now)} ${formatSupportMessageTime(message.createdAt)}`,
        messages: currentDayMessages
      })
    }
    currentDayMessages.push(message)
  }
  return messagesByDay
}

export default groupSupportMessagesByDay
