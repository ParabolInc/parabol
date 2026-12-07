import parabolMark from '../../../../static/images/brand/mark-color@3x.png'
import AuthToken from '../../database/types/AuthToken'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import getSupportAuthor from '../getSupportAuthor'

const pg = getKysely()
const loaders: ReturnType<typeof getNewDataLoader>[] = []

let orgId: string
let threadId: number
let customerId: string
let staffId: string
let rowlessSuperUserId: string

const customerToken = () => new AuthToken({sub: 'someoneElse', tms: []})
const superUserToken = () => new AuthToken({sub: 'someoneElse', tms: [], rol: 'su'})

const insertUser = async (label: string) => {
  const id = `supportAuthor${label}|${generateUID()}`
  await pg
    .insertInto('User')
    .values({
      id,
      email: `${id}@example.com`,
      picture: `https://example.com/User/${id}/picture/avatar.png`,
      preferredName: `${label} Name`
    })
    .execute()
  return id
}

const getLoader = () => {
  const loader = getNewDataLoader('getSupportAuthor.test')
  loaders.push(loader)
  return loader
}

beforeAll(async () => {
  orgId = `supportAuthorOrg|${generateUID()}`
  await pg.insertInto('Organization').values({id: orgId, name: 'Support Author Org'}).execute()
  customerId = await insertUser('Customer')
  staffId = await insertUser('Staff')
  rowlessSuperUserId = await insertUser('RowlessSuperUser')
  await pg.updateTable('User').set({rol: 'su'}).where('id', '=', rowlessSuperUserId).execute()
  const thread = await pg
    .insertInto('SupportThread')
    .values({orgId, subject: 'Trial', startedBy: customerId})
    .returning('id')
    .executeTakeFirstOrThrow()
  threadId = thread.id
  await pg
    .insertInto('SupportThreadMember')
    .values({threadId, userId: customerId, isStaff: false})
    .execute()
  await pg
    .insertInto('SupportThreadMember')
    .values({threadId, userId: staffId, isStaff: true})
    .execute()
})

afterEach(() => {
  loaders.splice(0).forEach((loader) => {
    loader.dispose()
  })
})

afterAll(async () => {
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', [customerId, staffId, rowlessSuperUserId]).execute()
  await pg.destroy()
})

test('staff show as the Parabol mark, by name, to anyone but a superuser', async () => {
  const author = await getSupportAuthor(threadId, staffId, getLoader(), customerToken())
  expect(author).toEqual({
    userId: staffId,
    orgId,
    name: 'Staff Name',
    picture: parabolMark,
    isStaff: true
  })
  expect(author?.picture).not.toContain(staffId)
})

test('staff show as the Parabol mark to a viewer with no token', async () => {
  const author = await getSupportAuthor(threadId, staffId, getLoader(), null)
  expect(author?.picture).toBe(parabolMark)
})

test('a superuser sees the real picture of staff', async () => {
  const author = await getSupportAuthor(threadId, staffId, getLoader(), superUserToken())
  expect(author?.picture).toBe(`https://example.com/User/${staffId}/picture/avatar.png`)
})

test.each([
  ['a customer', customerToken],
  ['a superuser', superUserToken]
])('a customer author keeps their own picture for %s', async (_name, getToken) => {
  const author = await getSupportAuthor(threadId, customerId, getLoader(), getToken())
  expect(author).toEqual({
    userId: customerId,
    orgId,
    name: 'Customer Name',
    picture: `https://example.com/User/${customerId}/picture/avatar.png`,
    isStaff: false
  })
})

test('no author for a missing id, a missing user or a missing thread', async () => {
  expect(await getSupportAuthor(threadId, null, getLoader(), customerToken())).toBeNull()
  expect(await getSupportAuthor(threadId, 'nobody', getLoader(), customerToken())).toBeNull()
  expect(await getSupportAuthor(-1, customerId, getLoader(), customerToken())).toBeNull()
})

test('a superuser with no member row reads as staff', async () => {
  const author = await getSupportAuthor(threadId, rowlessSuperUserId, getLoader(), customerToken())
  expect(author).toMatchObject({userId: rowlessSuperUserId, picture: parabolMark, isStaff: true})
})
