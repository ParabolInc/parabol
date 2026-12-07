import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import getKysely from '../../postgres/getKysely'
import publish from '../../utils/publish'
import publishSupportThreadEvent from '../publishSupportThreadEvent'
import {
  cleanUpSupportSeeds,
  insertSupportOrg,
  insertSupportUser,
  seedSupportThread
} from './supportSeed'

jest.mock('../../utils/publish', () => ({__esModule: true, default: jest.fn()}))

const pg = getKysely()
const subOptions = {mutatorId: 'mutatorSocket', operationId: 'operation'}

let customerId: string
let threadId: number

const publishMessageEvent = async (isStaffOnly: boolean) => {
  const dataLoader = getNewDataLoader('publishSupportThreadEvent.test')
  try {
    await publishSupportThreadEvent(
      'AddSupportMessagePayload',
      {threadId, messageId: 1},
      {isStaffOnly, dataLoader, subOptions}
    )
  } finally {
    dataLoader.dispose()
  }
}

beforeAll(async () => {
  customerId = await insertSupportUser('Customer')
  const leaverId = await insertSupportUser('Leaver')
  const staffId = await insertSupportUser('Staff')
  const orgId = await insertSupportOrg([
    {userId: customerId},
    {userId: leaverId, removedAt: new Date()},
    {userId: staffId}
  ])
  ;({threadId} = await seedSupportThread({orgId, customerId, staffId}))
  await pg
    .insertInto('SupportThreadMember')
    .values({threadId, userId: leaverId, isStaff: false})
    .execute()
})

beforeEach(() => {
  jest.mocked(publish).mockClear()
})

afterAll(async () => {
  await cleanUpSupportSeeds()
  await pg.destroy()
})

test('an event reaches customers still in the organization and staff, never a staff row or someone who left', async () => {
  await publishMessageEvent(false)
  const data = {threadId, messageId: 1}
  expect(jest.mocked(publish).mock.calls).toEqual([
    ['notification', customerId, 'AddSupportMessagePayload', data, subOptions],
    ['support', 'staff', 'AddSupportMessagePayload', data, subOptions]
  ])
})

test('a staff-only event goes to the staff channel alone', async () => {
  await publishMessageEvent(true)
  expect(jest.mocked(publish).mock.calls).toEqual([
    ['support', 'staff', 'AddSupportMessagePayload', {threadId, messageId: 1}, subOptions]
  ])
})
