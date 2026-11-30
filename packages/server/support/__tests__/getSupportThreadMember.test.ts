import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import getSupportThreadMember from '../getSupportThreadMember'
import SupportMessageId from '../SupportMessageId'
import SupportThreadId from '../SupportThreadId'

const pg = getKysely()
const loaders: ReturnType<typeof getNewDataLoader>[] = []

let orgId: string
let threadId: number
let customerId: string
let teammateId: string
let staffId: string
let strangerId: string
let teammateOrgUserId: string

const insertUser = async (label: string) => {
  const id = `support${label}|${generateUID()}`
  await pg
    .insertInto('User')
    .values({
      id,
      email: `${id}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: id
    })
    .execute()
  return id
}

const getLoader = () => {
  const loader = getNewDataLoader('getSupportThreadMember.test')
  loaders.push(loader)
  return loader
}

const setTeammateRemovedAt = (removedAt: Date | null) =>
  pg.updateTable('OrganizationUser').set({removedAt}).where('id', '=', teammateOrgUserId).execute()

beforeAll(async () => {
  orgId = `supportOrg|${generateUID()}`
  await pg.insertInto('Organization').values({id: orgId, name: 'Support Org'}).execute()
  customerId = await insertUser('Customer')
  teammateId = await insertUser('Teammate')
  staffId = await insertUser('Staff')
  strangerId = await insertUser('Stranger')
  teammateOrgUserId = generateUID()
  await pg
    .insertInto('OrganizationUser')
    .values([
      {id: generateUID(), orgId, userId: customerId},
      {id: teammateOrgUserId, orgId, userId: teammateId}
    ])
    .execute()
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
      {threadId, userId: teammateId, isStaff: false},
      {threadId, userId: staffId, isStaff: true}
    ])
    .execute()
})

afterEach(() => {
  loaders.splice(0).forEach((loader) => {
    loader.dispose()
  })
})

afterAll(async () => {
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg
    .deleteFrom('User')
    .where('id', 'in', [customerId, teammateId, staffId, strangerId])
    .execute()
  await pg.destroy()
})

test('a thread id round-trips, and nothing else reads as one', () => {
  expect(SupportThreadId.split(SupportThreadId.join(42))).toBe(42)
  expect(SupportMessageId.split(SupportMessageId.join(42))).toBe(42)
  ;['page:123', SupportMessageId.join(42), 'supportThread:abc', 'supportThread', ''].forEach(
    (id) => {
      expect(SupportThreadId.split(id)).toBeNull()
    }
  )
})

test('a member still in the org can open the thread', async () => {
  expect(await getSupportThreadMember(threadId, customerId, getLoader())).toMatchObject({
    userId: customerId,
    isStaff: false
  })
})

test('a member removed from the org cannot, and gets it back when re-added', async () => {
  await setTeammateRemovedAt(new Date())
  expect(await getSupportThreadMember(threadId, teammateId, getLoader())).toBeNull()
  await setTeammateRemovedAt(null)
  expect(await getSupportThreadMember(threadId, teammateId, getLoader())).toMatchObject({
    userId: teammateId
  })
})

test('a staff member can open it without being in the org', async () => {
  expect(await getSupportThreadMember(threadId, staffId, getLoader())).toMatchObject({
    isStaff: true
  })
})

test('someone with no membership, or a thread that does not exist, gets nothing', async () => {
  expect(await getSupportThreadMember(threadId, strangerId, getLoader())).toBeNull()
  expect(await getSupportThreadMember(-1, customerId, getLoader())).toBeNull()
})
