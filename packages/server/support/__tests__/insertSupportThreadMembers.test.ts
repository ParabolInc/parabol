import {setTimeout as sleep} from 'node:timers/promises'
import {sql} from 'kysely'
import AuthToken from '../../database/types/AuthToken'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import getKysely from '../../postgres/getKysely'
import insertSupportMessage from '../insertSupportMessage'
import insertSupportThreadMembers from '../insertSupportThreadMembers'
import isSupportStaffWriter from '../isSupportStaffWriter'
import parseSupportMessageContent from '../parseSupportMessageContent'
import doc from './doc'
import {cleanUpSupportSeeds, insertSupportOrg, insertSupportUser} from './supportSeed'

const pg = getKysely()

let customerId: string
let staffId: string
let employeeId: string
let threadId: number

const getMembers = () =>
  pg
    .selectFrom('SupportThreadMember')
    .select(['userId', 'isStaff'])
    .where('threadId', '=', threadId)
    .orderBy('createdAt')
    .orderBy('userId')
    .execute()

const getMember = (userId: string) =>
  pg
    .selectFrom('SupportThreadMember')
    .selectAll()
    .where('threadId', '=', threadId)
    .where('userId', '=', userId)
    .executeTakeFirstOrThrow()

const getMessage = (id: number) =>
  pg.selectFrom('SupportMessage').selectAll().where('id', '=', id).executeTakeFirstOrThrow()

const isEmployeeStaffWriter = async (authToken: AuthToken) => {
  const dataLoader = getNewDataLoader('insertSupportThreadMembers.test')
  try {
    return await isSupportStaffWriter(threadId, employeeId, authToken, dataLoader)
  } finally {
    dataLoader.dispose()
  }
}

const waitUntilBackendWaitsOnALock = async (getPid: () => number) => {
  for (let attempt = 0; attempt < 200; attempt++) {
    const {rows} = await sql<{waiting: number}>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity
      WHERE pid = ${getPid()} AND wait_event_type = 'Lock'`.execute(pg)
    if (rows[0]!.waiting > 0) return
    await sleep(25)
  }
  throw new Error('The backend never waited on a lock')
}

beforeAll(async () => {
  customerId = await insertSupportUser('Customer')
  staffId = await insertSupportUser('Staff')
  employeeId = await insertSupportUser('Employee')
  const orgId = await insertSupportOrg([{userId: customerId}, {userId: employeeId}])
  const thread = await pg
    .insertInto('SupportThread')
    .values({orgId, subject: 'Billing question', startedBy: customerId})
    .returning('id')
    .executeTakeFirstOrThrow()
  threadId = thread.id
  await pg
    .insertInto('SupportThreadMember')
    .values({threadId, userId: customerId, isStaff: false})
    .execute()
})

beforeEach(async () => {
  await pg
    .deleteFrom('SupportThreadMember')
    .where('threadId', '=', threadId)
    .where('userId', '!=', customerId)
    .execute()
  await pg.deleteFrom('SupportMessage').where('threadId', '=', threadId).execute()
})

afterAll(async () => {
  await cleanUpSupportSeeds()
  await pg.destroy()
})

test('adds people once, leaves an existing row as it is, and refuses a missing thread', async () => {
  await pg.transaction().execute((trx) =>
    insertSupportThreadMembers(trx, threadId, [
      {userId: staffId, isStaff: true},
      {userId: customerId, isStaff: true},
      {userId: staffId, isStaff: false}
    ])
  )
  expect(await getMembers()).toEqual([
    {userId: customerId, isStaff: false},
    {userId: staffId, isStaff: true}
  ])
  await expect(
    pg
      .transaction()
      .execute((trx) => insertSupportThreadMembers(trx, -1, [{userId: staffId, isStaff: true}]))
  ).rejects.toMatchObject({message: 'Support thread not found', extensions: {code: 'NOT_FOUND'}})
})

test('it returns only the people it added', async () => {
  const addedUserIds = await pg.transaction().execute((trx) =>
    insertSupportThreadMembers(trx, threadId, [
      {userId: customerId, isStaff: false},
      {userId: employeeId, isStaff: false}
    ])
  )
  expect(addedUserIds).toEqual([employeeId])
})

test('a staff author with no row joins as staff and is marked seen up to their message', async () => {
  const {messageId} = await pg.transaction().execute((trx) =>
    insertSupportMessage(trx, {
      threadId,
      authorId: staffId,
      isStaffAuthor: true,
      isInternal: false,
      ...parseSupportMessageContent(doc('On it'), [])
    })
  )
  expect(await getMember(staffId)).toMatchObject({
    isStaff: true,
    lastSeenAt: (await getMessage(messageId)).createdAt
  })
})

test.each<[string, boolean | null, 'su' | null, boolean]>([
  ['a superuser with no row', null, 'su', true],
  ['a customer with no row', null, null, false],
  ['a superuser with a staff row', true, 'su', true],
  ['a staff row holder who is no longer a superuser', true, null, false],
  ['a superuser who is a customer member', false, 'su', false]
])('decides whether %s writes as staff', async (_name, rowIsStaff, rol, isStaffWriter) => {
  if (rowIsStaff !== null) {
    await pg
      .insertInto('SupportThreadMember')
      .values({threadId, userId: employeeId, isStaff: rowIsStaff})
      .execute()
  }
  const authToken = new AuthToken({sub: employeeId, tms: [], rol})
  expect(await isEmployeeStaffWriter(authToken)).toBe(isStaffWriter)
})

test('adding a person while a staff message to the same thread is in flight waits for it, and both finish', async () => {
  let releaseStaffSend!: () => void
  const staffSendCanFinish = new Promise<void>((resolve) => {
    releaseStaffSend = resolve
  })
  let threadIsLocked!: () => void
  const threadLocked = new Promise<void>((resolve) => {
    threadIsLocked = resolve
  })
  const staffSend = pg.transaction().execute(async (trx) => {
    await trx
      .selectFrom('SupportThread')
      .select('id')
      .where('id', '=', threadId)
      .forUpdate()
      .execute()
    threadIsLocked()
    await staffSendCanFinish
    await insertSupportThreadMembers(trx, threadId, [{userId: employeeId, isStaff: true}])
  })
  await threadLocked
  let addPid = 0
  const add = pg.transaction().execute(async (trx) => {
    const {rows} = await sql<{pid: number}>`SELECT pg_backend_pid() AS pid`.execute(trx)
    addPid = rows[0]!.pid
    await insertSupportThreadMembers(trx, threadId, [{userId: employeeId, isStaff: false}])
  })
  try {
    await waitUntilBackendWaitsOnALock(() => addPid)
  } finally {
    releaseStaffSend()
  }
  const results = await Promise.allSettled([staffSend, add])
  expect(results.map(({status}) => status)).toEqual(['fulfilled', 'fulfilled'])
  expect(await getMember(employeeId)).toMatchObject({isStaff: true})
})

test('adds people in user id order, so an add waiting on the first person holds up nobody after them', async () => {
  const [firstUserId, secondUserId] =
    staffId < employeeId ? [staffId, employeeId] : [employeeId, staffId]
  let releaseFirstUserAdd!: () => void
  const firstUserAddCanFinish = new Promise<void>((resolve) => {
    releaseFirstUserAdd = resolve
  })
  let firstUserIsBeingAdded!: () => void
  const firstUserBeingAdded = new Promise<void>((resolve) => {
    firstUserIsBeingAdded = resolve
  })
  const firstUserAdd = pg.transaction().execute(async (trx) => {
    await insertSupportThreadMembers(trx, threadId, [{userId: firstUserId, isStaff: false}])
    firstUserIsBeingAdded()
    await firstUserAddCanFinish
  })
  await firstUserBeingAdded
  let bothUsersAddPid = 0
  const bothUsersAdd = pg.transaction().execute(async (trx) => {
    const {rows} = await sql<{pid: number}>`SELECT pg_backend_pid() AS pid`.execute(trx)
    bothUsersAddPid = rows[0]!.pid
    await insertSupportThreadMembers(trx, threadId, [
      {userId: secondUserId, isStaff: true},
      {userId: firstUserId, isStaff: true}
    ])
  })
  const addSecondUserWithoutWaiting = () =>
    pg.transaction().execute(async (trx) => {
      await sql`SET LOCAL lock_timeout = '500ms'`.execute(trx)
      await insertSupportThreadMembers(trx, threadId, [{userId: secondUserId, isStaff: false}])
    })
  try {
    await waitUntilBackendWaitsOnALock(() => bothUsersAddPid)
    await expect(addSecondUserWithoutWaiting()).resolves.toBeUndefined()
  } finally {
    releaseFirstUserAdd()
  }
  const results = await Promise.allSettled([firstUserAdd, bothUsersAdd])
  expect(results.map(({status}) => status)).toEqual(['fulfilled', 'fulfilled'])
})
