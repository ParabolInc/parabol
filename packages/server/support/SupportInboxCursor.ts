import SupportThreadId from './SupportThreadId'

const SupportInboxCursor = {
  join: ({id, lastMessageAt}: {id: number; lastMessageAt: Date}) =>
    `${lastMessageAt.toISOString()}|${SupportThreadId.join(id)}`,
  split: (cursor: string): {lastMessageAt: Date; threadId: number} | null => {
    const [isoDate = '', threadKey = '', ...rest] = cursor.split('|')
    if (rest.length > 0) return null
    const lastMessageAt = new Date(isoDate)
    if (Number.isNaN(lastMessageAt.getTime()) || lastMessageAt.toISOString() !== isoDate) {
      return null
    }
    const threadId = SupportThreadId.split(threadKey)
    return threadId === null ? null : {lastMessageAt, threadId}
  }
}

export default SupportInboxCursor
