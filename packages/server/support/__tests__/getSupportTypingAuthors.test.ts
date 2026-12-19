import {execute, parse} from 'graphql'
import parabolMark from '../../../../static/images/brand/mark-color@3x.png'
import AuthToken from '../../database/types/AuthToken'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import buildTestSchema from '../../graphql/__tests__/buildTestSchema'
import SetSupportTypingPayload from '../../graphql/public/types/SetSupportTypingPayload'
import SupportThread from '../../graphql/public/types/SupportThread'
import getKysely from '../../postgres/getKysely'
import getRedis from '../../utils/getRedis'
import getSupportTypingAuthors from '../getSupportTypingAuthors'
import setSupportTypingState, {
  getSupportTypingKey,
  getSupportTypingMember,
  getSupportTypingSocketKey,
  type SupportTypingKind
} from '../setSupportTypingState'
import {
  cleanUpSupportSeeds,
  insertSupportOrg,
  insertSupportUser,
  seedSupportThread
} from './supportSeed'

const pg = getKysely()
const redis = getRedis()
const originalSupportChatEnabled = process.env.SUPPORT_CHAT_ENABLED
const schema = buildTestSchema({SetSupportTypingPayload, SupportThread})
const TYPING_EVENT = parse(`subscription {
  notificationSubscription {
    SetSupportTypingPayload { thread { typingAuthors { userId name picture isStaff } } }
  }
}`)

let orgId: string
let threadId: number
let customerId: string
let staffId: string
let rowlessStaffId: string
let otherStaffId: string

const staffSocketId = `typingAuthorsStaff-${generateUID()}`
const rowlessStaffSocketId = `typingAuthorsRowlessStaff-${generateUID()}`
const rowlessStaffSecondTabSocketId = `typingAuthorsRowlessStaffSecondTab-${generateUID()}`
const customerSocketId = `typingAuthorsCustomer-${generateUID()}`
const socketIds = [
  staffSocketId,
  rowlessStaffSocketId,
  rowlessStaffSecondTabSocketId,
  customerSocketId
]
const getCraftedSocketId = () => `${customerSocketId}:${otherStaffId}`

const typeIn = (userId: string, socketId: string, kind: SupportTypingKind | null) =>
  setSupportTypingState(threadId, userId, socketId, kind)

const readTypingAuthors = async (authToken: AuthToken) => {
  const dataLoader = getNewDataLoader('getSupportTypingAuthors.test')
  try {
    return await getSupportTypingAuthors(threadId, authToken, dataLoader)
  } finally {
    dataLoader.dispose()
  }
}

const readTypingUserIds = async (viewerId: string, rol?: 'su') =>
  (await readTypingAuthors(new AuthToken({sub: viewerId, tms: [], rol})))
    .map(({userId}) => userId)
    .sort()

beforeAll(async () => {
  process.env.SUPPORT_CHAT_ENABLED = 'true'
  customerId = await insertSupportUser('TypingCustomer')
  staffId = await insertSupportUser('TypingStaff')
  rowlessStaffId = await insertSupportUser('TypingRowlessStaff')
  otherStaffId = await insertSupportUser('TypingOtherStaff')
  await pg
    .updateTable('User')
    .set({rol: 'su'})
    .where('id', 'in', [staffId, rowlessStaffId, otherStaffId])
    .execute()
  orgId = await insertSupportOrg([{userId: customerId}])
  ;({threadId} = await seedSupportThread({orgId, customerId, staffId}))
})

beforeEach(async () => {
  await typeIn(staffId, staffSocketId, 'note')
  await typeIn(rowlessStaffId, rowlessStaffSocketId, 'reply')
  await typeIn(customerId, customerSocketId, 'reply')
})

afterEach(async () => {
  await redis.del(
    getSupportTypingKey(threadId, 'reply'),
    getSupportTypingKey(threadId, 'note'),
    ...[...socketIds, getCraftedSocketId()].map(getSupportTypingSocketKey)
  )
})

afterAll(async () => {
  if (originalSupportChatEnabled === undefined) delete process.env.SUPPORT_CHAT_ENABLED
  else process.env.SUPPORT_CHAT_ENABLED = originalSupportChatEnabled
  await cleanUpSupportSeeds()
  await Promise.all([pg.destroy(), redis.quit()])
})

test('a customer sees staff writing a reply, as Parabol Support, but not staff writing a note', async () => {
  const customerToken = new AuthToken({sub: customerId, tms: []})
  expect(await readTypingAuthors(customerToken)).toEqual([
    {userId: rowlessStaffId, orgId, name: rowlessStaffId, picture: parabolMark, isStaff: true}
  ])
  const dataLoader = getNewDataLoader('getSupportTypingAuthors.test')
  const result = await execute({
    schema,
    document: TYPING_EVENT,
    rootValue: {
      notificationSubscription: {
        fieldName: 'SetSupportTypingPayload',
        SetSupportTypingPayload: {threadId}
      }
    },
    contextValue: {authToken: customerToken, dataLoader}
  })
  dataLoader.dispose()
  expect(result).toEqual({
    data: {
      notificationSubscription: {
        SetSupportTypingPayload: {
          thread: {
            typingAuthors: [
              {userId: null, name: rowlessStaffId, picture: parabolMark, isStaff: true}
            ]
          }
        }
      }
    }
  })
})

test('staff see everyone writing, notes included, but not themselves', async () => {
  expect(await readTypingUserIds(staffId, 'su')).toEqual([customerId, rowlessStaffId].sort())
  expect(await readTypingUserIds(otherStaffId, 'su')).toEqual(
    [customerId, staffId, rowlessStaffId].sort()
  )
})

test("an expired entry isn't listed, even while another typist keeps the set alive", async () => {
  await typeIn(rowlessStaffId, rowlessStaffSocketId, 'reply')
  const replyKey = getSupportTypingKey(threadId, 'reply')
  const customerMember = getSupportTypingMember(customerSocketId, customerId)
  await redis.zadd(replyKey, Date.now() - 1000, customerMember)
  expect(await readTypingUserIds(staffId, 'su')).toEqual([rowlessStaffId])
  expect(await redis.zscore(replyKey, customerMember)).toBeNull()
})

test('a person typing in two tabs is listed once', async () => {
  await typeIn(rowlessStaffId, rowlessStaffSecondTabSocketId, 'reply')
  expect(await readTypingUserIds(customerId)).toEqual([rowlessStaffId])
})

test("a socket id holding a colon and another person's id still names the real typist", async () => {
  await typeIn(customerId, customerSocketId, null)
  await typeIn(customerId, getCraftedSocketId(), 'reply')
  expect(await readTypingUserIds(staffId, 'su')).toEqual([customerId, rowlessStaffId].sort())
})
