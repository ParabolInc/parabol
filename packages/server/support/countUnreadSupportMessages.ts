import type {SupportMessage} from '../postgres/types'

export default function countUnreadSupportMessages(
  messages: readonly SupportMessage[],
  viewerId: string,
  lastSeenAt: Date | null
): number {
  return messages.filter(
    ({createdBy, createdAt}) => createdBy !== viewerId && (!lastSeenAt || createdAt > lastSeenAt)
  ).length
}
