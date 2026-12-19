import AuthToken from '../../database/types/AuthToken'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import getRedis from '../../utils/getRedis'
import {getUserSocketCount} from '../../utils/getUserSocketCount'
import publish from '../../utils/publish'
import getSupportTypingAuthors from '../getSupportTypingAuthors'
import setSupportTypingState, {
  getSupportTypingKey,
  getSupportTypingSocketKey
} from '../setSupportTypingState'
import stopSupportTyping from '../stopSupportTyping'
import {
  cleanUpSupportSeeds,
  insertSupportOrg,
  insertSupportUser,
  seedSupportThread
} from './supportSeed'

jest.mock('../../utils/publish', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../utils/getUserSocketCount', () => ({getUserSocketCount: jest.fn()}))

const pg = getKysely()
const redis = getRedis()
const tabASocketId = `stopTypingTabA-${generateUID()}`
const tabBSocketId = `stopTypingTabB-${generateUID()}`

let customerId: string
let staffId: string
let replyThreadId: number
let noteThreadId: number

const getPublishCalls = () => jest.mocked(publish).mock.calls

const readTypingUserIdsAsStaff = async () => {
  const dataLoader = getNewDataLoader('stopSupportTyping.test')
  try {
    const staffToken = new AuthToken({sub: staffId, tms: [], rol: 'su'})
    const authors = await getSupportTypingAuthors(replyThreadId, staffToken, dataLoader)
    return authors.map(({userId}) => userId)
  } finally {
    dataLoader.dispose()
  }
}

beforeAll(async () => {
  customerId = await insertSupportUser('StopTypingCustomer')
  staffId = await insertSupportUser('StopTypingStaff')
  await pg.updateTable('User').set({rol: 'su'}).where('id', '=', staffId).execute()
  const orgId = await insertSupportOrg([{userId: customerId}])
  ;({threadId: replyThreadId} = await seedSupportThread({orgId, customerId, staffId}))
  ;({threadId: noteThreadId} = await seedSupportThread({orgId, customerId, staffId}))
  jest.mocked(getUserSocketCount).mockResolvedValue(1)
})

beforeEach(() => {
  jest.mocked(publish).mockClear()
})

afterEach(async () => {
  await redis.del(
    ...[replyThreadId, noteThreadId].flatMap((threadId) => [
      getSupportTypingKey(threadId, 'reply'),
      getSupportTypingKey(threadId, 'note')
    ]),
    getSupportTypingSocketKey(tabASocketId),
    getSupportTypingSocketKey(tabBSocketId)
  )
})

afterAll(async () => {
  await cleanUpSupportSeeds()
  await Promise.all([pg.destroy(), redis.quit()])
})

test('it clears each thread the socket was typing in, telling customers only about replies', async () => {
  await setSupportTypingState(replyThreadId, staffId, tabASocketId, 'reply')
  await setSupportTypingState(noteThreadId, staffId, tabASocketId, 'note')
  await stopSupportTyping(staffId, tabASocketId)
  const replyData = {threadId: replyThreadId}
  const noteData = {threadId: noteThreadId}
  expect(getPublishCalls()).toEqual(
    expect.arrayContaining([
      ['notification', customerId, 'SetSupportTypingPayload', replyData, {}],
      ['support', 'staff', 'SetSupportTypingPayload', replyData, {}],
      ['support', 'staff', 'SetSupportTypingPayload', noteData, {}]
    ])
  )
  expect(getPublishCalls()).toHaveLength(3)
  const remainingEntries = await Promise.all([
    redis.zrange(getSupportTypingKey(replyThreadId, 'reply'), 0, -1),
    redis.zrange(getSupportTypingKey(noteThreadId, 'note'), 0, -1),
    redis.smembers(getSupportTypingSocketKey(tabASocketId))
  ])
  expect(remainingEntries).toEqual([[], [], []])
})

test("a closed tab's typing clears while another tab of the same person stays connected", async () => {
  await setSupportTypingState(replyThreadId, customerId, tabASocketId, 'reply')
  expect(await readTypingUserIdsAsStaff()).toEqual([customerId])
  await stopSupportTyping(customerId, tabASocketId)
  expect(getPublishCalls()).toHaveLength(2)
  expect(await readTypingUserIdsAsStaff()).toEqual([])
})

test('typing from a tab that stays open survives another tab closing', async () => {
  await setSupportTypingState(replyThreadId, customerId, tabASocketId, 'reply')
  await setSupportTypingState(replyThreadId, customerId, tabBSocketId, 'reply')
  await stopSupportTyping(customerId, tabASocketId)
  expect(await readTypingUserIdsAsStaff()).toEqual([customerId])
})

test('a second call publishes nothing', async () => {
  await setSupportTypingState(replyThreadId, customerId, tabASocketId, 'reply')
  await stopSupportTyping(customerId, tabASocketId)
  expect(getPublishCalls()).toHaveLength(2)
  await stopSupportTyping(customerId, tabASocketId)
  expect(getPublishCalls()).toHaveLength(2)
})
