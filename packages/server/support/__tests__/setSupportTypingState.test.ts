import SUPPORT_TYPING_TTL from 'parabol-client/shared/SUPPORT_TYPING_TTL'
import generateUID from '../../generateUID'
import getRedis from '../../utils/getRedis'
import setSupportTypingState, {
  getSupportTypingKey,
  getSupportTypingMember,
  getSupportTypingSocketKey
} from '../setSupportTypingState'

const redis = getRedis()
const threadId = 1_000_000_000 + Math.floor(Math.random() * 1_000_000_000)
const userId = `supportTypist-${generateUID()}`
const socketId = `setTypingSocket-${generateUID()}`
const replyKey = getSupportTypingKey(threadId, 'reply')
const noteKey = getSupportTypingKey(threadId, 'note')
const socketKey = getSupportTypingSocketKey(socketId)
const member = getSupportTypingMember(socketId, userId)

afterEach(async () => {
  await redis.del(replyKey, noteKey, socketKey)
})

afterAll(async () => {
  await redis.quit()
})

test('starting to type a reply adds the entry once, so a repeat changes nothing', async () => {
  expect(await setSupportTypingState(threadId, userId, socketId, 'reply')).toEqual({
    isReplyChanged: true,
    isNoteChanged: false
  })
  const shortenedExpiry = Date.now() + 1000
  await redis.zadd(replyKey, shortenedExpiry, member)
  expect(await setSupportTypingState(threadId, userId, socketId, 'reply')).toEqual({
    isReplyChanged: false,
    isNoteChanged: false
  })
  expect(Number(await redis.zscore(replyKey, member))).toBeGreaterThan(shortenedExpiry)
})

test('switching to a note moves the entry from replies to notes', async () => {
  await setSupportTypingState(threadId, userId, socketId, 'reply')
  expect(await setSupportTypingState(threadId, userId, socketId, 'note')).toEqual({
    isReplyChanged: true,
    isNoteChanged: true
  })
  expect(await redis.zrange(replyKey, 0, -1)).toEqual([])
  expect(await redis.zrange(noteKey, 0, -1)).toEqual([member])
})

test("stopping removes the entry from both and from the socket's list of threads", async () => {
  await setSupportTypingState(threadId, userId, socketId, 'note')
  expect(await redis.smembers(socketKey)).toEqual([String(threadId)])
  expect(await setSupportTypingState(threadId, userId, socketId, null)).toEqual({
    isReplyChanged: false,
    isNoteChanged: true
  })
  expect(await redis.zrange(replyKey, 0, -1)).toEqual([])
  expect(await redis.zrange(noteKey, 0, -1)).toEqual([])
  expect(await redis.smembers(socketKey)).toEqual([])
})

test('every key it writes expires, and so does every entry', async () => {
  const startedAt = Date.now()
  await setSupportTypingState(threadId, userId, socketId, 'reply')
  const keyLifetimes = await Promise.all([redis.pttl(replyKey), redis.pttl(socketKey)])
  keyLifetimes.forEach((keyLifetime) => {
    expect(keyLifetime).toBeGreaterThanOrEqual(1)
    expect(keyLifetime).toBeLessThanOrEqual(SUPPORT_TYPING_TTL)
  })
  const entryExpiry = Number(await redis.zscore(replyKey, member))
  expect(entryExpiry).toBeGreaterThanOrEqual(startedAt)
  expect(entryExpiry).toBeLessThanOrEqual(Date.now() + SUPPORT_TYPING_TTL)
})

test('a call with no socket writes no socket index', async () => {
  await setSupportTypingState(threadId, userId, null, 'reply')
  expect(await redis.zrange(replyKey, 0, -1)).toEqual([`http:${userId}`])
  expect(
    await redis.exists(
      getSupportTypingSocketKey('http'),
      getSupportTypingSocketKey('null'),
      getSupportTypingSocketKey('undefined')
    )
  ).toBe(0)
})

test('an entry whose expiry passed counts as new when it starts again', async () => {
  await setSupportTypingState(threadId, userId, socketId, 'reply')
  await redis.zadd(replyKey, Date.now() - 1000, member)
  expect(await setSupportTypingState(threadId, userId, socketId, 'reply')).toEqual({
    isReplyChanged: true,
    isNoteChanged: false
  })
})

test('stopping after the entry expired still counts as a change', async () => {
  await setSupportTypingState(threadId, userId, socketId, 'reply')
  await redis.zadd(replyKey, Date.now() - 1000, member)
  expect(await setSupportTypingState(threadId, userId, socketId, null)).toEqual({
    isReplyChanged: true,
    isNoteChanged: false
  })
  expect(await redis.smembers(socketKey)).toEqual([])
})

test('a stop sent over a socket ends typing that started over HTTP', async () => {
  await setSupportTypingState(threadId, userId, null, 'reply')
  expect(await setSupportTypingState(threadId, userId, socketId, null)).toEqual({
    isReplyChanged: true,
    isNoteChanged: false
  })
  expect(await redis.zrange(replyKey, 0, -1)).toEqual([])
})
