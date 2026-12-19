import getKysely from '../../postgres/getKysely'
import publish from '../../utils/publish'
import publishSupportStaffPresence from '../publishSupportStaffPresence'
import {
  cleanUpSupportSeeds,
  insertSupportOrg,
  insertSupportUser,
  seedSupportThread
} from './supportSeed'

jest.mock('../../utils/publish', () => ({__esModule: true, default: jest.fn()}))

const pg = getKysely()

let staffId: string
let idleStaffId: string
let openCustomerId: string
let openThreadId: number

const getPublishCalls = () => jest.mocked(publish).mock.calls

beforeAll(async () => {
  staffId = await insertSupportUser('PresenceStaff')
  idleStaffId = await insertSupportUser('PresenceIdleStaff')
  openCustomerId = await insertSupportUser('PresenceOpenCustomer')
  const resolvedCustomerId = await insertSupportUser('PresenceResolvedCustomer')
  const otherStaffId = await insertSupportUser('PresenceOtherStaff')
  await pg
    .updateTable('User')
    .set({rol: 'su'})
    .where('id', 'in', [staffId, idleStaffId, otherStaffId])
    .execute()
  const orgId = await insertSupportOrg([{userId: openCustomerId}, {userId: resolvedCustomerId}])
  const staffOrgId = await insertSupportOrg([{userId: staffId}])
  ;({threadId: openThreadId} = await seedSupportThread({
    orgId,
    customerId: openCustomerId,
    staffId
  }))
  const {threadId: resolvedThreadId} = await seedSupportThread({
    orgId,
    customerId: resolvedCustomerId,
    staffId
  })
  await pg
    .updateTable('SupportThread')
    .set({status: 'resolved', resolvedAt: new Date(), resolvedBy: staffId})
    .where('id', '=', resolvedThreadId)
    .execute()
  await seedSupportThread({orgId: staffOrgId, customerId: staffId, staffId: otherStaffId})
  await seedSupportThread({orgId, customerId: openCustomerId, staffId: otherStaffId})
})

beforeEach(async () => {
  jest.mocked(publish).mockClear()
  await pg.updateTable('User').set({rol: 'su'}).where('id', '=', staffId).execute()
})

afterAll(async () => {
  await cleanUpSupportSeeds()
  await pg.destroy()
})

test("it reaches the customers of the staffer's open threads only", async () => {
  await publishSupportStaffPresence(staffId, true)
  expect(getPublishCalls()).toEqual([
    [
      'notification',
      openCustomerId,
      'UpdateSupportStaffPresencePayload',
      {threadId: openThreadId, isStaffOnline: true}
    ]
  ])
})

test('going offline carries no presence, so readers count sockets', async () => {
  await publishSupportStaffPresence(staffId, false)
  expect(getPublishCalls()).toEqual([
    ['notification', openCustomerId, 'UpdateSupportStaffPresencePayload', {threadId: openThreadId}]
  ])
})

test('a staffer in no open thread publishes nothing', async () => {
  await publishSupportStaffPresence(staffId, true)
  expect(getPublishCalls()).toHaveLength(1)
  await publishSupportStaffPresence(idleStaffId, true)
  expect(getPublishCalls()).toHaveLength(1)
})

test('a staffer who is no longer a superuser publishes nothing', async () => {
  await publishSupportStaffPresence(staffId, true)
  expect(getPublishCalls()).toHaveLength(1)
  await pg.updateTable('User').set({rol: null}).where('id', '=', staffId).execute()
  await publishSupportStaffPresence(staffId, true)
  expect(getPublishCalls()).toHaveLength(1)
})
