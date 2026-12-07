import {z} from 'zod'
import SupportThreadId from './SupportThreadId'

const lastMessageAtSchema = z.iso.datetime({precision: 3}).refine((iso) => !iso.startsWith('0000-'))

const SupportInboxCursor = {
  join: ({id, lastMessageAt}: {id: number; lastMessageAt: Date}) =>
    `${lastMessageAt.toISOString()}|${SupportThreadId.join(id)}`,
  split: (cursor: string): {lastMessageAt: Date; threadId: number} | null => {
    const [isoDate = '', threadKey = '', ...rest] = cursor.split('|')
    const parsedLastMessageAt = lastMessageAtSchema.safeParse(isoDate)
    if (rest.length > 0 || !parsedLastMessageAt.success) return null
    const threadId = SupportThreadId.split(threadKey)
    return threadId === null ? null : {lastMessageAt: new Date(parsedLastMessageAt.data), threadId}
  }
}

export default SupportInboxCursor
