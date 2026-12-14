import '../../../../scripts/webpack/utils/dotenv'
import {Client} from 'pg'
import {createPGTables, truncatePGTables} from '../../__tests__/common'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import getRedis from '../../utils/getRedis'
import {getNewDataLoader} from '../getNewDataLoader'

const TEST_DB = 'organizationUsersByUserIdOrgIdTest'

const addUsers = (userIds: string[]) =>
  getKysely()
    .insertInto('User')
    .values(userIds.map((id) => ({id, email: `${id}@parabol.co`, picture: '', preferredName: id})))
    .execute()

const addOrg = async (members: {userId: string; removedAt?: Date}[]) => {
  const orgId = generateUID()
  await getKysely()
    .with('Org', (qc) => qc.insertInto('Organization').values({id: orgId, name: 'foog'}))
    .insertInto('OrganizationUser')
    .values(
      members.map(({userId, removedAt}) => ({
        id: generateUID(),
        orgId,
        userId,
        removedAt: removedAt ?? null
      }))
    )
    .execute()
  return orgId
}

beforeAll(async () => {
  const pg = getKysely(TEST_DB)
  await pg.schema.createSchema(TEST_DB).ifNotExists().execute()
  await createPGTables('Organization', 'User', 'OrganizationUser')
})

afterEach(async () => {
  jest.restoreAllMocks()
  await truncatePGTables('Organization', 'User', 'OrganizationUser')
})

afterAll(async () => {
  const pg = getKysely()
  await pg.schema.dropSchema(TEST_DB).cascade().execute()
  await pg.destroy()
  getRedis().quit()
})

test('a team checking each member against its org reads them all in one statement', async () => {
  await addUsers(['u1', 'u2', 'u3'])
  const org1 = await addOrg([{userId: 'u1'}, {userId: 'u2', removedAt: new Date('2026-01-01')}])
  const org2 = await addOrg([{userId: 'u3'}])
  const query = jest.spyOn(Client.prototype, 'query')

  const organizationUsers = await getNewDataLoader('test')
    .get('organizationUsersByUserIdOrgId')
    .loadMany([
      {userId: 'u1', orgId: org1},
      {userId: 'u2', orgId: org1},
      {userId: 'u3', orgId: org1},
      {userId: 'u3', orgId: org2},
      {userId: '', orgId: org1}
    ])

  expect(organizationUsers).toEqual([
    expect.objectContaining({userId: 'u1', orgId: org1}),
    null,
    null,
    expect.objectContaining({userId: 'u3', orgId: org2}),
    null
  ])
  const organizationUserStatements = query.mock.calls.filter(
    ([text]) => typeof text === 'string' && text.includes('from "OrganizationUser"')
  )
  expect(organizationUserStatements).toHaveLength(1)
})

test('keys missing a user or an org load nothing', async () => {
  const query = jest.spyOn(Client.prototype, 'query')

  const organizationUsers = await getNewDataLoader('test')
    .get('organizationUsersByUserIdOrgId')
    .loadMany([
      {userId: '', orgId: 'org'},
      {userId: 'u1', orgId: ''}
    ])

  expect(organizationUsers).toEqual([null, null])
  expect(query).not.toHaveBeenCalled()
})
