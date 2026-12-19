import {setTimeout as sleep} from 'node:timers/promises'
import {sql} from 'kysely'
import getKysely from '../../postgres/getKysely'
import insertSupportMessage, {type NewSupportMessage} from '../insertSupportMessage'
import markSupportThreadSeen from '../markSupportThreadSeen'
import parseSupportMessageContent from '../parseSupportMessageContent'
import doc from './doc'
import {cleanUpSupportSeeds, insertSupportOrg, insertSupportUser} from './supportSeed'

const pg = getKysely()

let orgId: string
let customerId: string
let staffId: string
let threadId: number

const newMessage = (overrides: Partial<NewSupportMessage> = {}): NewSupportMessage => ({
  threadId,
  authorId: customerId,
  isStaffAuthor: false,
  isInternal: false,
  ...parseSupportMessageContent(doc('Hello'), []),
  ...overrides
})

const send = (overrides: Partial<NewSupportMessage> = {}) =>
  pg.transaction().execute((trx) => insertSupportMessage(trx, newMessage(overrides)))

const insert = async (overrides: Partial<NewSupportMessage> = {}) =>
  (await send(overrides)).messageId

const makeBarrier = (parties: number) => {
  let arrived = 0
  let open!: () => void
  const opened = new Promise<void>((resolve) => {
    open = resolve
  })
  return async () => {
    arrived++
    if (arrived === parties) open()
    await opened
  }
}

const getThread = () =>
  pg.selectFrom('SupportThread').selectAll().where('id', '=', threadId).executeTakeFirstOrThrow()

const getMember = (userId: string) =>
  pg
    .selectFrom('SupportThreadMember')
    .selectAll()
    .where('threadId', '=', threadId)
    .where('userId', '=', userId)
    .executeTakeFirstOrThrow()

const getMessage = (id: number) =>
  pg.selectFrom('SupportMessage').selectAll().where('id', '=', id).executeTakeFirstOrThrow()

const countMessages = async (plaintextContent: string) => {
  const messages = await pg
    .selectFrom('SupportMessage')
    .select('id')
    .where('threadId', '=', threadId)
    .where('plaintextContent', '=', plaintextContent)
    .execute()
  return messages.length
}

const resolveThread = () =>
  pg
    .updateTable('SupportThread')
    .set({status: 'resolved', resolvedAt: new Date(), resolvedBy: staffId})
    .where('id', '=', threadId)
    .execute()

const sendAtTheSameTime = (messages: NewSupportMessage[]) => {
  const allTransactionsAreOpen = makeBarrier(messages.length)
  return Promise.all(
    messages.map((message) =>
      pg.transaction().execute(async (trx) => {
        await allTransactionsAreOpen()
        const {messageId} = await insertSupportMessage(trx, message)
        return messageId
      })
    )
  )
}

const expectTimesToFollowWriteOrder = async (messageIds: number[]) => {
  const messages = await Promise.all(messageIds.map(getMessage))
  const [writtenFirst, writtenSecond] = messages.sort((a, b) => a.id - b.id)
  expect(writtenSecond!.createdAt.getTime()).toBeGreaterThanOrEqual(
    writtenFirst!.createdAt.getTime()
  )
  expect((await getThread()).lastMessageAt).toEqual(writtenSecond!.createdAt)
}

const waitUntilBackendWaitsOnALock = async (getPid: () => number) => {
  for (let attempt = 0; attempt < 80; attempt++) {
    const {rows} = await sql<{waiting: number}>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity
      WHERE pid = ${getPid()} AND wait_event_type = 'Lock'`.execute(pg)
    if (rows[0]!.waiting > 0) return
    await sleep(25)
  }
  throw new Error('The second send never waited on a lock')
}

beforeAll(async () => {
  orgId = await insertSupportOrg([])
  customerId = await insertSupportUser('Customer')
  staffId = await insertSupportUser('Staff')
  const thread = await pg
    .insertInto('SupportThread')
    .values({orgId, subject: 'Billing question', startedBy: customerId})
    .returning('id')
    .executeTakeFirstOrThrow()
  threadId = thread.id
  await pg
    .insertInto('SupportThreadMember')
    .values([
      {threadId, userId: customerId, isStaff: false},
      {threadId, userId: staffId, isStaff: true}
    ])
    .execute()
})

beforeEach(async () => {
  await pg.deleteFrom('SupportMessage').where('threadId', '=', threadId).execute()
  await pg
    .updateTable('SupportThread')
    .set({status: 'open', resolvedAt: null, resolvedBy: null})
    .where('id', '=', threadId)
    .execute()
  await pg
    .updateTable('SupportThreadMember')
    .set({lastSeenAt: null})
    .where('threadId', '=', threadId)
    .execute()
})

afterAll(async () => {
  await cleanUpSupportSeeds()
  await pg.destroy()
})

test('a customer reply reopens a resolved thread and dates it by the reply', async () => {
  await resolveThread()
  const messageId = await insert({})
  const {createdAt} = await getMessage(messageId)
  expect(await getThread()).toMatchObject({
    status: 'open',
    resolvedAt: null,
    resolvedBy: null,
    lastMessageAt: createdAt
  })
})

test('a staff reply leaves a resolved thread resolved', async () => {
  await resolveThread()
  const messageId = await insert({authorId: staffId, isStaffAuthor: true})
  const {createdAt} = await getMessage(messageId)
  expect(await getThread()).toMatchObject({status: 'resolved', lastMessageAt: createdAt})
})

test('an internal note moves neither the status nor lastMessageAt', async () => {
  await resolveThread()
  const {lastMessageAt: lastMessageAtBefore} = await getThread()
  await insert({authorId: staffId, isStaffAuthor: true, isInternal: true})
  expect(await getThread()).toMatchObject({
    status: 'resolved',
    lastMessageAt: lastMessageAtBefore
  })
})

test('the author’s lastSeenAt moves up to their message and never back', async () => {
  const anHourFromNow = new Date(Date.now() + 60 * 60 * 1000)
  await pg
    .updateTable('SupportThreadMember')
    .set({lastSeenAt: anHourFromNow})
    .where('threadId', '=', threadId)
    .where('userId', '=', customerId)
    .execute()
  await insert({})
  expect((await getMember(customerId)).lastSeenAt).toEqual(anHourFromNow)

  await pg
    .updateTable('SupportThreadMember')
    .set({lastSeenAt: null})
    .where('threadId', '=', threadId)
    .where('userId', '=', customerId)
    .execute()
  const secondId = await insert({...parseSupportMessageContent(doc('Second'), [])})
  const {createdAt} = await getMessage(secondId)
  expect((await getMember(customerId)).lastSeenAt).toEqual(createdAt)
})

test('the same text from the same person within 2 minutes is one message', async () => {
  const content = parseSupportMessageContent(doc('Could we get 2 more weeks?'), [])
  const first = await send(content)
  const replayed = await send(content)
  expect(first.isReplay).toBe(false)
  expect(replayed).toEqual({messageId: first.messageId, isReplay: true})
  expect(await countMessages('Could we get 2 more weeks?')).toBe(1)
})

test('the same text from someone else within 2 minutes is a new message', async () => {
  const first = await insert({...parseSupportMessageContent(doc('Thanks!'), [])})
  const second = await insert({
    authorId: staffId,
    isStaffAuthor: true,
    ...parseSupportMessageContent(doc('Thanks!'), [])
  })
  expect(second).not.toBe(first)
  expect(await countMessages('Thanks!')).toBe(2)
})

test('the same text after someone else replied publicly is a new message', async () => {
  const content = parseSupportMessageContent(doc('Yes'), [])
  const first = await send(content)
  await sleep(5)
  await insert({
    authorId: staffId,
    isStaffAuthor: true,
    ...parseSupportMessageContent(doc('Shall we extend to Dec 14?'), [])
  })
  const second = await send(content)
  expect(second.isReplay).toBe(false)
  expect(second.messageId).not.toBe(first.messageId)
  expect(await countMessages('Yes')).toBe(2)
})

test('the same text after someone else’s internal note is still a replay', async () => {
  const content = parseSupportMessageContent(doc('Yes'), [])
  const first = await send(content)
  await insert({
    authorId: staffId,
    isStaffAuthor: true,
    isInternal: true,
    ...parseSupportMessageContent(doc('Customer is confirming the extension'), [])
  })
  const second = await send(content)
  expect(second).toEqual({messageId: first.messageId, isReplay: true})
  expect(await countMessages('Yes')).toBe(1)
})

test('two identical sends at once are one message', async () => {
  const content = parseSupportMessageContent(doc('Sent twice at once'), [])
  const bothTransactionsAreOpen = makeBarrier(2)
  const sendOnce = () =>
    pg.transaction().execute(async (trx) => {
      await bothTransactionsAreOpen()
      return insertSupportMessage(trx, newMessage(content))
    })
  const [first, second] = await Promise.all([sendOnce(), sendOnce()])
  expect(second.messageId).toBe(first.messageId)
  expect([first.isReplay, second.isReplay].sort()).toEqual([false, true])
  expect(await countMessages('Sent twice at once')).toBe(1)
})

test('a send that waits on a send still in flight is replayed, not written again', async () => {
  const content = parseSupportMessageContent(doc('Sent while the first was in flight'), [])
  let secondSend: ReturnType<typeof send> | undefined
  let secondSendPid = 0
  const first = await pg.transaction().execute(async (trx) => {
    const firstSend = await insertSupportMessage(trx, newMessage(content))
    secondSend = pg.transaction().execute(async (secondTrx) => {
      const {rows} = await sql<{pid: number}>`SELECT pg_backend_pid() AS pid`.execute(secondTrx)
      secondSendPid = rows[0]!.pid
      return insertSupportMessage(secondTrx, newMessage(content))
    })
    await waitUntilBackendWaitsOnALock(() => secondSendPid)
    return firstSend
  })
  expect(first.isReplay).toBe(false)
  expect(await secondSend).toEqual({messageId: first.messageId, isReplay: true})
  expect(await countMessages('Sent while the first was in flight')).toBe(1)
})

test('the same text after 2 minutes is a new message', async () => {
  const first = await insert({...parseSupportMessageContent(doc('Still waiting on this'), [])})
  await pg
    .updateTable('SupportMessage')
    .set({createdAt: new Date(Date.now() - 3 * 60 * 1000)})
    .where('id', '=', first)
    .execute()
  const second = await insert({...parseSupportMessageContent(doc('Still waiting on this'), [])})
  expect(second).not.toBe(first)
})

test('a note and a public reply with the same text are two messages', async () => {
  const staffText = {
    authorId: staffId,
    isStaffAuthor: true,
    ...parseSupportMessageContent(doc('Extended to Dec 14'), [])
  }
  const noteId = await insert({...staffText, isInternal: true})
  const replyId = await insert({...staffText, isInternal: false})
  expect(replyId).not.toBe(noteId)
  expect((await getMessage(replyId)).isInternal).toBe(false)
})

test('a message is never newer than the lastSeenAt set from it, nor than lastMessageAt', async () => {
  for (let count = 1; count <= 5; count++) {
    const messageId = await insert({...parseSupportMessageContent(doc(`Message ${count}`), [])})
    const {createdAt} = await getMessage(messageId)
    await markSupportThreadSeen(pg, threadId, staffId, createdAt)
    const {rows} = await sql<{authorHasSeen: boolean; otherHasSeen: boolean; isLatest: boolean}>`
      SELECT m."createdAt" <= author."lastSeenAt" AS "authorHasSeen",
        m."createdAt" <= other."lastSeenAt" AS "otherHasSeen",
        m."createdAt" = thread."lastMessageAt" AS "isLatest"
      FROM "SupportMessage" m
      JOIN "SupportThread" thread ON thread.id = m."threadId"
      JOIN "SupportThreadMember" author ON author."threadId" = m."threadId" AND author."userId" = ${customerId}
      JOIN "SupportThreadMember" other ON other."threadId" = m."threadId" AND other."userId" = ${staffId}
      WHERE m.id = ${messageId}`.execute(pg)
    expect(rows[0]).toEqual({authorHasSeen: true, otherHasSeen: true, isLatest: true})
  }
})

test('a message with a NUL in it is stored without the NUL', async () => {
  const messageId = await insert({...parseSupportMessageContent(doc('Null\u0000 byte'), [])})
  const message = await getMessage(messageId)
  expect(message.plaintextContent).toBe('Null byte')
  expect(JSON.stringify(message.content)).toContain('Null byte')
})

test('two people writing at once get times in the order they wrote', async () => {
  const messageIds = await sendAtTheSameTime([
    newMessage(parseSupportMessageContent(doc('From the customer'), [])),
    newMessage({
      authorId: staffId,
      isStaffAuthor: true,
      ...parseSupportMessageContent(doc('From staff'), [])
    })
  ])
  expect(new Set(messageIds).size).toBe(2)
  await expectTimesToFollowWriteOrder(messageIds)
})

test('a message written later gets a later time, even from a transaction that began earlier', async () => {
  let startWriting!: () => void
  const mayStartWriting = new Promise<void>((resolve) => {
    startWriting = resolve
  })
  let markBegun!: () => void
  const hasBegun = new Promise<void>((resolve) => {
    markBegun = resolve
  })
  const beganEarlier = pg.transaction().execute(async (trx) => {
    markBegun()
    await mayStartWriting
    const {messageId} = await insertSupportMessage(
      trx,
      newMessage({
        authorId: staffId,
        isStaffAuthor: true,
        ...parseSupportMessageContent(doc('From staff'), [])
      })
    )
    return messageId
  })
  await hasBegun
  await sleep(20)
  let writtenFirst: number
  try {
    writtenFirst = await insert({...parseSupportMessageContent(doc('From the customer'), [])})
  } finally {
    startWriting()
  }
  const writtenSecond = await beganEarlier
  expect(writtenSecond).toBeGreaterThan(writtenFirst)
  await expectTimesToFollowWriteOrder([writtenFirst, writtenSecond])
})

test('two long messages that differ only after the first 2000 characters are two messages', async () => {
  const sharedStart = 'y'.repeat(2000)
  const first = await insert({...parseSupportMessageContent(doc(`${sharedStart}A`), [])})
  const second = await insert({...parseSupportMessageContent(doc(`${sharedStart}B`), [])})
  expect(second).not.toBe(first)
  expect(await countMessages(sharedStart)).toBe(2)
  expect(await insert({...parseSupportMessageContent(doc(`${sharedStart}A`), [])})).toBe(first)
})

test('a thread that does not exist is refused', async () => {
  await expect(insert({threadId: 0})).rejects.toThrow(
    expect.objectContaining({
      message: 'Support thread not found',
      extensions: {code: 'NOT_FOUND'}
    })
  )
})

test('a long message keeps its content whole and 2000 characters of plain text', async () => {
  const messageId = await insert({...parseSupportMessageContent(doc('y'.repeat(5000)), [])})
  const message = await getMessage(messageId)
  expect(message.plaintextContent).toHaveLength(2000)
  expect(JSON.stringify(message.content)).toContain('y'.repeat(5000))
})
