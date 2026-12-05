import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import getKysely from '../../postgres/getKysely'
import {getUserSocketCount} from '../../utils/getUserSocketCount'
import getIsSupportStaffOnline from '../getIsSupportStaffOnline'
import {
  cleanUpSupportSeeds,
  insertSupportOrg,
  insertSupportUser,
  seedSupportThread
} from './supportSeed'

jest.mock('../../utils/getUserSocketCount', () => ({getUserSocketCount: jest.fn()}))

const pg = getKysely()

let customerId: string
let staffId: string
let threadId: number

const mockOnlineUsers = (onlineUserIds: string[]) => {
  jest
    .mocked(getUserSocketCount)
    .mockImplementation(async (userId) => (onlineUserIds.includes(userId) ? 1 : 0))
}

const setStaffRole = (rol: 'su' | null) =>
  pg.updateTable('User').set({rol}).where('id', '=', staffId).execute()

const readIsStaffOnline = async () => {
  const dataLoader = getNewDataLoader('getIsSupportStaffOnline.test')
  try {
    return await getIsSupportStaffOnline(threadId, dataLoader)
  } finally {
    dataLoader.dispose()
  }
}

beforeAll(async () => {
  customerId = await insertSupportUser('PresenceCustomer')
  staffId = await insertSupportUser('PresenceStaff')
  const orgId = await insertSupportOrg([{userId: customerId}])
  ;({threadId} = await seedSupportThread({orgId, customerId, staffId}))
})

beforeEach(async () => {
  await setStaffRole('su')
})

afterAll(async () => {
  await cleanUpSupportSeeds()
  await pg.destroy()
})

test('true while a staff member of the thread has a socket', async () => {
  mockOnlineUsers([staffId])
  expect(await readIsStaffOnline()).toBe(true)
})

test('false when only customers are online', async () => {
  mockOnlineUsers([customerId])
  expect(await readIsStaffOnline()).toBe(false)
})

test('false for a staff row whose holder is no longer a superuser', async () => {
  mockOnlineUsers([staffId])
  await setStaffRole(null)
  expect(await readIsStaffOnline()).toBe(false)
})
