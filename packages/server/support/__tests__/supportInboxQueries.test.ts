import type {Kysely} from 'kysely'
import ms from 'ms'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import type {DB} from '../../postgres/types/pg'
import getSupportInboxCounts from '../getSupportInboxCounts'
import parseSupportMessageContent from '../parseSupportMessageContent'
import SupportInboxCursor from '../SupportInboxCursor'
import SupportThreadId from '../SupportThreadId'
import selectSupportInboxThreads, {
  type SupportInboxThreadsOptions
} from '../selectSupportInboxThreads'
import {normalizeSupportInboxSearch} from '../supportInboxConditions'
import doc from './doc'
import explainQuery, {flattenPlan} from './explainQuery'
import {cleanUpSupportSeeds, insertSupportOrg, insertSupportUser} from './supportSeed'

const pg = getKysely()
const insertedThreadIds: number[] = []
const helloMessage = parseSupportMessageContent(doc('Hello'), [])

class RollBack extends Error {}

type InboxMessage = {authorId: string | null; isInternal: boolean; createdAt: Date}

type InboxThread = {
  orgId: string
  subject?: string
  status?: 'open' | 'resolved'
  lastMessageAt?: Date
  isStaffStarted?: boolean
  members?: {userId: string; isStaff: boolean}[]
  messages?: InboxMessage[]
}

type Author = 'customer' | 'staff' | 'staffNote' | 'deletedAuthor' | 'employeeAsCustomer'

const insertInboxThread = async (
  db: Kysely<DB>,
  {
    orgId,
    subject = 'Where did my retro go?',
    status = 'open',
    lastMessageAt,
    isStaffStarted = false,
    members = [],
    messages = []
  }: InboxThread
) => {
  const newestPublicMessageAt = messages
    .filter(({isInternal}) => !isInternal)
    .map(({createdAt}) => createdAt)
    .sort((a, b) => b.getTime() - a.getTime())[0]
  const {id: threadId} = await db
    .insertInto('SupportThread')
    .values({
      orgId,
      subject,
      status,
      isStaffStarted,
      lastMessageAt: lastMessageAt ?? newestPublicMessageAt ?? new Date()
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  insertedThreadIds.push(threadId)
  if (members.length) {
    await db
      .insertInto('SupportThreadMember')
      .values(members.map((member) => ({threadId, ...member})))
      .execute()
  }
  if (messages.length) {
    await db
      .insertInto('SupportMessage')
      .values(
        messages.map(({authorId, isInternal, createdAt}) => ({
          threadId,
          createdBy: authorId,
          isInternal,
          createdAt,
          ...helloMessage
        }))
      )
      .execute()
  }
  return threadId
}

const insertNorthwind = async () => {
  const customerId = await insertSupportUser('Customer')
  const teammateId = await insertSupportUser('Teammate')
  const employeeId = await insertSupportUser('Employee')
  const staffId = await insertSupportUser('Staff')
  const orgName = `Northwind ${generateUID()}`
  const orgId = await insertSupportOrg(
    [{userId: customerId, role: 'BILLING_LEADER'}, {userId: teammateId}, {userId: employeeId}],
    orgName
  )
  return {orgId, orgName, customerId, teammateId, employeeId, staffId}
}

const listThreads = async (options: SupportInboxThreadsOptions) =>
  (await selectSupportInboxThreads(options).execute()).map(({id}) => id)

const timeAgo = (milliseconds: number) => new Date(Date.now() - milliseconds)

afterAll(async () => {
  if (insertedThreadIds.length) {
    await pg.deleteFrom('SupportThread').where('id', 'in', insertedThreadIds).execute()
  }
  await cleanUpSupportSeeds()
  await pg.destroy()
})

test.each([
  [' acme ', 'acme'],
  ['', null],
  ['   ', null],
  [null, null],
  ['a\u0000b', 'ab'],
  ['x'.repeat(300), 'x'.repeat(100)]
])('the search %j is %j', (search, normalized) => {
  expect(normalizeSupportInboxSearch(search)).toBe(normalized)
})

test('a cursor round-trips, and nothing else reads as one', () => {
  const lastMessageAt = new Date('2026-11-30T09:05:00.123Z')
  expect(SupportInboxCursor.split(SupportInboxCursor.join({id: 42, lastMessageAt}))).toEqual({
    lastMessageAt,
    threadId: 42
  })
  ;[
    '',
    'garbage',
    '2026-11-30T09:05:00.123Z',
    `soon|${SupportThreadId.join(1)}`,
    '2026-11-30T09:05:00.123Z|page:1',
    `-004714-01-01T00:00:00.000Z|${SupportThreadId.join(1)}`,
    `+275760-09-13T00:00:00.000Z|${SupportThreadId.join(1)}`,
    `0000-01-01T00:00:00.000Z|${SupportThreadId.join(1)}`
  ].forEach((cursor) => {
    expect(SupportInboxCursor.split(cursor)).toBeNull()
  })
})

test('open lists open threads newest message first, and resolved lists the resolved ones', async () => {
  const {orgId} = await insertNorthwind()
  const openOldest = await insertInboxThread(pg, {orgId, lastMessageAt: timeAgo(ms('3h'))})
  const openNewest = await insertInboxThread(pg, {orgId, lastMessageAt: timeAgo(ms('1h'))})
  const openMiddle = await insertInboxThread(pg, {orgId, lastMessageAt: timeAgo(ms('2h'))})
  const resolvedThread = await insertInboxThread(pg, {
    orgId,
    status: 'resolved',
    lastMessageAt: timeAgo(ms('30m'))
  })
  expect(await listThreads({filter: 'open', search: orgId, first: 10, after: null})).toEqual([
    openNewest,
    openMiddle,
    openOldest
  ])
  expect(await listThreads({filter: 'resolved', search: orgId, first: 10, after: null})).toEqual([
    resolvedThread
  ])
})

test.each<[string, Author[], boolean]>([
  ['a customer wrote last', ['customer'], true],
  ['staff replied last', ['customer', 'staff'], false],
  ['an internal note follows the customer', ['customer', 'staffNote'], true],
  ['an internal note follows a staff reply', ['customer', 'staff', 'staffNote'], false],
  ['a deleted account wrote last', ['customer', 'deletedAuthor'], true],
  ['staff started it and nobody answered', ['staff'], false],
  ['staff started it and a customer answered', ['staff', 'customer'], true],
  ['a Parabol employee wrote as a customer member', ['employeeAsCustomer'], true]
])('when %s %j, waiting on us is %s', async (_name, authors, isWaiting) => {
  const {orgId, customerId, employeeId, staffId} = await insertNorthwind()
  await pg.updateTable('User').set({rol: 'su'}).where('id', '=', employeeId).execute()
  const authorIds: Record<Author, string | null> = {
    customer: customerId,
    staff: staffId,
    staffNote: staffId,
    deletedAuthor: null,
    employeeAsCustomer: employeeId
  }
  const firstMessageAt = Date.now() - ms('1h')
  const threadId = await insertInboxThread(pg, {
    orgId,
    isStaffStarted: authors[0] === 'staff',
    members: [
      {userId: customerId, isStaff: false},
      {userId: employeeId, isStaff: false},
      {userId: staffId, isStaff: true}
    ],
    messages: authors.map((author, index) => ({
      authorId: authorIds[author],
      isInternal: author === 'staffNote',
      createdAt: new Date(firstMessageAt + index * ms('1m'))
    }))
  })
  expect(
    (await listThreads({filter: 'waitingOnUs', search: orgId, first: 10, after: null})).includes(
      threadId
    )
  ).toBe(isWaiting)
})

test('a resolved thread a customer wrote last is not waiting on us', async () => {
  const {orgId, customerId} = await insertNorthwind()
  await insertInboxThread(pg, {
    orgId,
    status: 'resolved',
    members: [{userId: customerId, isStaff: false}],
    messages: [{authorId: customerId, isInternal: false, createdAt: timeAgo(ms('1m'))}]
  })
  expect(await listThreads({filter: 'waitingOnUs', search: orgId, first: 10, after: null})).toEqual(
    []
  )
})

test('the counts are the open threads and those waiting on us', async () => {
  const {orgId, customerId, staffId} = await insertNorthwind()
  const customerMessage = {authorId: customerId, isInternal: false, createdAt: timeAgo(ms('2m'))}
  const staffReply = {authorId: staffId, isInternal: false, createdAt: timeAgo(ms('1m'))}
  const members = [
    {userId: customerId, isStaff: false},
    {userId: staffId, isStaff: true}
  ]
  await pg
    .transaction()
    .setIsolationLevel('repeatable read')
    .execute(async (trx) => {
      const countsBefore = await getSupportInboxCounts(trx)
      await insertInboxThread(trx, {orgId, members, messages: [customerMessage]})
      await insertInboxThread(trx, {orgId, members, messages: [customerMessage, staffReply]})
      await insertInboxThread(trx, {
        orgId,
        status: 'resolved',
        members,
        messages: [customerMessage]
      })
      expect(await getSupportInboxCounts(trx)).toEqual({
        openCount: countsBefore.openCount + 2,
        waitingOnUsCount: countsBefore.waitingOnUsCount + 1
      })
      throw new RollBack()
    })
    .catch((error) => {
      if (!(error instanceof RollBack)) throw error
    })
})

test('search matches the subject, the org name, the org id, and anyone in the thread by name or email', async () => {
  const {orgId, orgName, customerId, teammateId} = await insertNorthwind()
  const teammateName = `Riley ${generateUID()}`
  const {email: teammateEmail} = await pg
    .updateTable('User')
    .set({preferredName: teammateName})
    .where('id', '=', teammateId)
    .returning('email')
    .executeTakeFirstOrThrow()
  const threadA = await insertInboxThread(pg, {
    orgId,
    subject: 'SAML setup with Okta',
    members: [{userId: customerId, isStaff: false}]
  })
  const threadB = await insertInboxThread(pg, {
    orgId,
    members: [
      {userId: customerId, isStaff: false},
      {userId: teammateId, isStaff: false}
    ]
  })
  expect(
    await listThreads({filter: 'open', search: 'saml SETUP', first: 10, after: null})
  ).toContain(threadA)
  expect(
    await listThreads({filter: 'open', search: orgName.slice(-10), first: 10, after: null})
  ).toEqual(expect.arrayContaining([threadA, threadB]))
  expect(await listThreads({filter: 'open', search: orgId, first: 10, after: null})).toEqual(
    expect.arrayContaining([threadA, threadB])
  )
  expect(
    await listThreads({
      filter: 'open',
      search: teammateEmail.toUpperCase(),
      first: 10,
      after: null
    })
  ).toEqual([threadB])
  expect(await listThreads({filter: 'open', search: teammateName, first: 10, after: null})).toEqual(
    [threadB]
  )
  expect(
    await listThreads({
      filter: 'open',
      search: `no such thing ${generateUID()}`,
      first: 10,
      after: null
    })
  ).toEqual([])
})

test('search treats %, _ and \\ as text', async () => {
  const {orgId} = await insertNorthwind()
  const uid = generateUID()
  const fiftyPercent = await insertInboxThread(pg, {orgId, subject: `50% off ${uid}`})
  await insertInboxThread(pg, {orgId, subject: `50x off ${uid}`})
  const underscored = await insertInboxThread(pg, {orgId, subject: `a_b ${uid}`})
  await insertInboxThread(pg, {orgId, subject: `axb ${uid}`})
  await insertInboxThread(pg, {orgId, subject: `ab ${uid}`})
  expect(
    await listThreads({filter: 'open', search: `50% off ${uid}`, first: 10, after: null})
  ).toEqual([fiftyPercent])
  expect(await listThreads({filter: 'open', search: `a_b ${uid}`, first: 10, after: null})).toEqual(
    [underscored]
  )
  expect(
    await listThreads({filter: 'open', search: `a\\b ${uid}`, first: 10, after: null})
  ).toEqual([])
})

test('pages follow on with no gap or repeat when threads share lastMessageAt', async () => {
  const {orgId} = await insertNorthwind()
  const lastMessageAt = new Date('2026-11-30T09:00:00.000Z')
  const sameTimeThreadIds = await Promise.all(
    Array.from({length: 5}, () => insertInboxThread(pg, {orgId, lastMessageAt}))
  )
  const pageOne = await selectSupportInboxThreads({
    filter: 'open',
    search: orgId,
    first: 2,
    after: null
  }).execute()
  const pageTwo = await selectSupportInboxThreads({
    filter: 'open',
    search: orgId,
    first: 2,
    after: SupportInboxCursor.split(SupportInboxCursor.join(pageOne[1]!))
  }).execute()
  const pageThree = await selectSupportInboxThreads({
    filter: 'open',
    search: orgId,
    first: 2,
    after: SupportInboxCursor.split(SupportInboxCursor.join(pageTwo[1]!))
  }).execute()
  expect(pageOne).toHaveLength(3)
  expect([...pageOne.slice(0, 2), ...pageTwo.slice(0, 2), ...pageThree].map(({id}) => id)).toEqual(
    [...sameTimeThreadIds].sort((a, b) => b - a)
  )
})

test('a thread that gets a message between pages is not repeated, and the rest still follow', async () => {
  const {orgId} = await insertNorthwind()
  await insertInboxThread(pg, {orgId, lastMessageAt: timeAgo(ms('1h'))})
  await insertInboxThread(pg, {orgId, lastMessageAt: timeAgo(ms('2h'))})
  const thirdThreadId = await insertInboxThread(pg, {orgId, lastMessageAt: timeAgo(ms('3h'))})
  const fourthThreadId = await insertInboxThread(pg, {orgId, lastMessageAt: timeAgo(ms('4h'))})
  const pageOne = await selectSupportInboxThreads({
    filter: 'open',
    search: orgId,
    first: 2,
    after: null
  }).execute()
  const pageOneIds = pageOne.slice(0, 2).map(({id}) => id)
  await pg
    .updateTable('SupportThread')
    .set({lastMessageAt: new Date()})
    .where('id', '=', fourthThreadId)
    .execute()
  const pageTwo = await selectSupportInboxThreads({
    filter: 'open',
    search: orgId,
    first: 2,
    after: SupportInboxCursor.split(SupportInboxCursor.join(pageOne[1]!))
  }).execute()
  const pageTwoIds = pageTwo.slice(0, 2).map(({id}) => id)
  expect(new Set([...pageOneIds, ...pageTwoIds]).size).toBe(pageOneIds.length + pageTwoIds.length)
  expect(pageTwoIds).toContain(thirdThreadId)
  expect(pageTwoIds).not.toContain(fourthThreadId)
})

test('search reaches people and organization names only by primary key from each thread', async () => {
  const plan = await explainQuery(
    selectSupportInboxThreads({filter: 'open', search: 'acme', first: 25, after: null}).compile()
  )
  const nodesOn = (relationName: string) =>
    flattenPlan(plan).filter((node) => node['Relation Name'] === relationName)
  const organizationLookups = nodesOn('Organization').filter(
    (node) =>
      node['Index Name'] !== 'idx_Organization_activeDomain' &&
      !node.Plans?.some((child) => child['Index Name'] === 'idx_Organization_activeDomain')
  )
  expect(nodesOn('User').length).toBeGreaterThan(0)
  expect(organizationLookups.length).toBeGreaterThan(0)
  nodesOn('User').forEach((node) =>
    expect(node).toMatchObject({'Index Name': 'User_pkey', 'Index Cond': expect.any(String)})
  )
  organizationLookups.forEach((node) =>
    expect(node).toMatchObject({
      'Index Name': 'Organization_pkey',
      'Index Cond': expect.any(String)
    })
  )
  expect(nodesOn('SupportThread')[0]!['Index Name']).toBe('idx_SupportThread_status_lastMessageAt')
})

test('the inbox counts loader is cleared with the support loaders', async () => {
  const {orgId, customerId} = await insertNorthwind()
  const loader = getNewDataLoader('supportInboxQueries.test')
  const countsBefore = await loader.get('supportInboxCounts').load('all')
  await insertInboxThread(pg, {
    orgId,
    members: [{userId: customerId, isStaff: false}],
    messages: [{authorId: customerId, isInternal: false, createdAt: new Date()}]
  })
  expect(await loader.get('supportInboxCounts').load('all')).toBe(countsBefore)
  loader.clearAll(['supportThreads', 'supportMessages'])
  expect(await loader.get('supportInboxCounts').load('all')).not.toBe(countsBefore)
  loader.dispose()
})
