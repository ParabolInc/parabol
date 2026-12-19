import type {GraphQLResolveInfo} from 'graphql'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import resolveSupportRule from '../../../../support/__tests__/resolveSupportRule'
import {
  cleanUpSupportSeeds,
  insertSupportOrg,
  insertSupportUser,
  seedSupportThread
} from '../../../../support/__tests__/supportSeed'
import SupportThreadId from '../../../../support/SupportThreadId'
import {
  getSupportTypingKey,
  getSupportTypingSocketKey
} from '../../../../support/setSupportTypingState'
import getRedis from '../../../../utils/getRedis'
import publish from '../../../../utils/publish'
import type {GQLContext} from '../../../graphql'
import type {MutationSetSupportTypingArgs} from '../../resolverTypes'
import SupportThread from '../../types/SupportThread'
import setSupportTyping from '../setSupportTyping'

jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))

const pg = getKysely()
const redis = getRedis()
const info = {} as GraphQLResolveInfo
const mutatorSocketId = `setSupportTypingSocket-${generateUID()}`
const subOptions = {mutatorId: mutatorSocketId, operationId: expect.any(String)}
const originalSupportChatEnabled = process.env.SUPPORT_CHAT_ENABLED
const typingThreadIds: number[] = []

let orgId: string
let customerId: string
let teammateId: string
let staffId: string
let customerToken: AuthToken
let staffToken: AuthToken

const withDataLoader = async <T>(
  run: (dataLoader: ReturnType<typeof getNewDataLoader>) => Promise<T>
) => {
  const dataLoader = getNewDataLoader('setSupportTyping.test')
  try {
    return await run(dataLoader)
  } finally {
    dataLoader.dispose()
  }
}

const setTyping = (args: MutationSetSupportTypingArgs, authToken: AuthToken) =>
  withDataLoader((dataLoader) => {
    if (typeof setSupportTyping !== 'function') throw new Error('expected a resolver function')
    const context = {authToken, dataLoader, socketId: mutatorSocketId} as GQLContext
    return Promise.resolve(setSupportTyping({}, args, context, info))
  })

const readTypingAuthors = (threadId: number, authToken: AuthToken) =>
  withDataLoader(async (dataLoader) => {
    const {typingAuthors} = SupportThread
    if (typeof typingAuthors !== 'function') throw new Error('expected a resolver function')
    const thread = await dataLoader.get('supportThreads').loadNonNull(threadId)
    return typingAuthors(thread, {}, {authToken, dataLoader} as GQLContext, info)
  })

const getPublishCalls = () => jest.mocked(publish).mock.calls

const seedThread = async () => {
  const {threadId} = await seedSupportThread({orgId, customerId, staffId})
  await pg
    .insertInto('SupportThreadMember')
    .values({threadId, userId: teammateId, isStaff: false})
    .execute()
  typingThreadIds.push(threadId)
  return {threadId, threadCode: SupportThreadId.join(threadId)}
}

const toCustomersAndStaff = (threadId: number) => [
  ['notification', customerId, 'SetSupportTypingPayload', {threadId}, subOptions],
  ['notification', teammateId, 'SetSupportTypingPayload', {threadId}, subOptions],
  ['support', 'staff', 'SetSupportTypingPayload', {threadId}, subOptions]
]

beforeAll(async () => {
  process.env.SUPPORT_CHAT_ENABLED = 'true'
  customerId = await insertSupportUser('Customer')
  teammateId = await insertSupportUser('Teammate')
  staffId = await insertSupportUser('Staff')
  orgId = await insertSupportOrg([{userId: customerId}, {userId: teammateId}])
  customerToken = new AuthToken({sub: customerId, tms: []})
  staffToken = new AuthToken({sub: staffId, tms: [], rol: 'su'})
})

beforeEach(() => {
  jest.mocked(publish).mockClear()
})

afterAll(async () => {
  if (originalSupportChatEnabled === undefined) delete process.env.SUPPORT_CHAT_ENABLED
  else process.env.SUPPORT_CHAT_ENABLED = originalSupportChatEnabled
  await redis.del(
    getSupportTypingSocketKey(mutatorSocketId),
    ...typingThreadIds.flatMap((threadId) => [
      getSupportTypingKey(threadId, 'reply'),
      getSupportTypingKey(threadId, 'note')
    ])
  )
  await cleanUpSupportSeeds()
  await Promise.all([pg.destroy(), redis.quit()])
})

test("a customer typing reaches the thread's customers and staff", async () => {
  const {threadId, threadCode} = await seedThread()
  expect(await setTyping({threadId: threadCode, isTyping: true}, customerToken)).toEqual({
    threadId
  })
  expect(getPublishCalls()).toEqual(toCustomersAndStaff(threadId))
})

test('a note being typed reaches staff only, from start to stop', async () => {
  const {threadId, threadCode} = await seedThread()
  await setTyping({threadId: threadCode, isTyping: true, isInternal: true}, staffToken)
  await setTyping({threadId: threadCode, isTyping: true, isInternal: true}, staffToken)
  await setTyping({threadId: threadCode, isTyping: false}, staffToken)
  const toStaff = ['support', 'staff', 'SetSupportTypingPayload', {threadId}, subOptions]
  expect(getPublishCalls()).toEqual([toStaff, toStaff])
})

test('typing again without a change publishes nothing', async () => {
  const {threadCode} = await seedThread()
  await setTyping({threadId: threadCode, isTyping: true}, customerToken)
  expect(getPublishCalls()).toHaveLength(3)
  await setTyping({threadId: threadCode, isTyping: true}, customerToken)
  expect(getPublishCalls()).toHaveLength(3)
})

test('switching from a reply to a note tells customers the reply stopped', async () => {
  const {threadId, threadCode} = await seedThread()
  await setTyping({threadId: threadCode, isTyping: true}, staffToken)
  expect(await readTypingAuthors(threadId, customerToken)).toHaveLength(1)
  jest.mocked(publish).mockClear()
  await setTyping({threadId: threadCode, isTyping: true, isInternal: true}, staffToken)
  expect(getPublishCalls()).toEqual(toCustomersAndStaff(threadId))
  expect(await readTypingAuthors(threadId, customerToken)).toEqual([])
})

test('a thread id that matches nothing is NOT_FOUND', async () => {
  const notFound = {extensions: {code: 'NOT_FOUND'}}
  await expect(
    setTyping({threadId: SupportThreadId.join(2_000_000_000), isTyping: true}, staffToken)
  ).rejects.toMatchObject(notFound)
  await expect(setTyping({threadId: 'garbage', isTyping: true}, staffToken)).rejects.toMatchObject(
    notFound
  )
})

test('a customer may not say they are writing an internal note', async () => {
  const {threadCode} = await seedThread()
  expect(
    await resolveSupportRule('Mutation', 'setSupportTyping', {
      authToken: customerToken,
      args: {threadId: threadCode, isTyping: true, isInternal: true}
    })
  ).toMatchObject({message: 'Not Parabol Admin'})
})
