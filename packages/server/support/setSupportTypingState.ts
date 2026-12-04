import SUPPORT_TYPING_TTL from 'parabol-client/shared/SUPPORT_TYPING_TTL'
import getRedis from '../utils/getRedis'

export type SupportTypingKind = 'reply' | 'note'
export type SupportTypingChange = {isReplyChanged: boolean; isNoteChanged: boolean}

const SUPPORT_TYPING_KINDS: SupportTypingKind[] = ['reply', 'note']

export const getSupportTypingKey = (threadId: number, kind: SupportTypingKind) =>
  kind === 'reply' ? `supportTyping:${threadId}` : `supportNoteTyping:${threadId}`

export const getSupportTypingSocketKey = (socketId: string) => `supportTypingSocket:${socketId}`

export const getSupportTypingMember = (socketId: string | null, userId: string) =>
  `${socketId ?? 'http'}:${userId}`

export const getSupportTypingUserId = (member: string) => member.slice(member.lastIndexOf(':') + 1)

export default async function setSupportTypingState(
  threadId: number,
  userId: string,
  socketId: string | null,
  kind: SupportTypingKind | null
): Promise<SupportTypingChange> {
  const now = Date.now()
  const member = getSupportTypingMember(socketId, userId)
  const removedKinds = SUPPORT_TYPING_KINDS.filter((typingKind) => typingKind !== kind)
  const endedMembers = socketId ? [member, getSupportTypingMember(null, userId)] : [member]
  const transaction = getRedis().multi()
  removedKinds.forEach((removedKind) => {
    transaction.zrem(getSupportTypingKey(threadId, removedKind), ...endedMembers)
  })
  SUPPORT_TYPING_KINDS.forEach((typingKind) => {
    transaction.zremrangebyscore(getSupportTypingKey(threadId, typingKind), '-inf', now)
  })
  if (kind) {
    const typingKey = getSupportTypingKey(threadId, kind)
    transaction
      .zadd(typingKey, now + SUPPORT_TYPING_TTL, member)
      .pexpire(typingKey, SUPPORT_TYPING_TTL)
  }
  if (socketId) {
    const socketKey = getSupportTypingSocketKey(socketId)
    if (kind) transaction.sadd(socketKey, threadId).pexpire(socketKey, SUPPORT_TYPING_TTL)
    else transaction.srem(socketKey, threadId)
  }
  const writeResults = (await transaction.exec()) ?? []
  const addResultIndex = removedKinds.length + SUPPORT_TYPING_KINDS.length
  const getIsChanged = (typingKind: SupportTypingKind) => {
    const resultIndex = typingKind === kind ? addResultIndex : removedKinds.indexOf(typingKind)
    return Number(writeResults[resultIndex]?.[1]) > 0
  }
  return {isReplyChanged: getIsChanged('reply'), isNoteChanged: getIsChanged('note')}
}
