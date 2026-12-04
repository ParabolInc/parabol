import ms from 'ms'
import getRedis from '../utils/getRedis'

export type SupportTypingKind = 'reply' | 'note'
export type SupportTypingChange = {isReplyChanged: boolean; isNoteChanged: boolean}

export const SUPPORT_TYPING_TTL = ms('5m')

export const getSupportTypingKey = (threadId: number, kind: SupportTypingKind) =>
  kind === 'reply' ? `supportTyping:${threadId}` : `supportNoteTyping:${threadId}`

export const getSupportTypingSocketKey = (socketId: string) => `supportTypingSocket:${socketId}`

export const getSupportTypingMember = (socketId: string | null, userId: string) =>
  `${socketId ?? 'http'}:${userId}`

export const getSupportTypingUserId = (member: string) => member.slice(member.indexOf(':') + 1)

export default async function setSupportTypingState(
  threadId: number,
  userId: string,
  socketId: string | null,
  kind: SupportTypingKind | null
): Promise<SupportTypingChange> {
  const now = Date.now()
  const replyKey = getSupportTypingKey(threadId, 'reply')
  const noteKey = getSupportTypingKey(threadId, 'note')
  const member = getSupportTypingMember(socketId, userId)
  const transaction = getRedis()
    .multi()
    .zremrangebyscore(replyKey, '-inf', now)
    .zremrangebyscore(noteKey, '-inf', now)
  const writeEntry = (key: string, isTyping: boolean) =>
    isTyping
      ? transaction.zadd(key, now + SUPPORT_TYPING_TTL, member)
      : transaction.zrem(key, member)
  writeEntry(replyKey, kind === 'reply')
  writeEntry(noteKey, kind === 'note')
  if (kind) transaction.pexpire(getSupportTypingKey(threadId, kind), SUPPORT_TYPING_TTL)
  if (socketId) {
    const socketKey = getSupportTypingSocketKey(socketId)
    if (kind) transaction.sadd(socketKey, threadId).pexpire(socketKey, SUPPORT_TYPING_TTL)
    else transaction.srem(socketKey, threadId)
  }
  const [, , replyWrite, noteWrite] = (await transaction.exec()) ?? []
  return {isReplyChanged: Number(replyWrite?.[1]) > 0, isNoteChanged: Number(noteWrite?.[1]) > 0}
}
