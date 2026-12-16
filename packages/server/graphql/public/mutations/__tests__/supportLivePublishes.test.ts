import type {GraphQLResolveInfo} from 'graphql'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import getKysely from '../../../../postgres/getKysely'
import doc from '../../../../support/__tests__/doc'
import {
  cleanUpSupportSeeds,
  insertSupportOrg,
  insertSupportUser,
  STAFF_REPLY_TEXT,
  seedSupportThread
} from '../../../../support/__tests__/supportSeed'
import SupportMessageId from '../../../../support/SupportMessageId'
import SupportThreadId from '../../../../support/SupportThreadId'
import publish from '../../../../utils/publish'
import type {GQLContext} from '../../../graphql'
import type {Resolver} from '../../resolverTypes'
import addSupportMessage from '../addSupportMessage'
import addSupportThreadMember from '../addSupportThreadMember'
import createSupportThread from '../createSupportThread'
import setSupportThreadSeen from '../setSupportThreadSeen'
import setSupportThreadStatus from '../setSupportThreadStatus'
import updateSupportMessage from '../updateSupportMessage'

jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))

const pg = getKysely()
const info = {} as GraphQLResolveInfo
const subOptions = {mutatorId: 'mutatorSocket', operationId: expect.any(String)}

let orgId: string
let customerId: string
let teammateId: string
let newcomerId: string
let staffId: string
let customerToken: AuthToken
let staffToken: AuthToken

const mutate = async <TResult, TArgs>(
  resolver: Resolver<TResult, Record<PropertyKey, never>, GQLContext, TArgs> | undefined,
  args: NoInfer<TArgs>,
  authToken: AuthToken
) => {
  if (typeof resolver !== 'function') throw new Error('expected a resolver function')
  const dataLoader = getNewDataLoader('supportLivePublishes')
  try {
    const context = {authToken, dataLoader, socketId: 'mutatorSocket'} as GQLContext
    return await resolver({}, args, context, info)
  } finally {
    dataLoader.dispose()
  }
}

const getPublishCalls = () => jest.mocked(publish).mock.calls

const seedThread = async () => {
  const {threadId, staffReplyId, internalNoteId} = await seedSupportThread({
    orgId,
    customerId,
    staffId
  })
  await pg
    .insertInto('SupportThreadMember')
    .values({threadId, userId: teammateId, isStaff: false})
    .execute()
  return {threadId, threadCode: SupportThreadId.join(threadId), staffReplyId, internalNoteId}
}

const toCustomersAndStaff = (type: string, data: Record<string, unknown>) => [
  ['notification', customerId, type, data, subOptions],
  ['notification', teammateId, type, data, subOptions],
  ['support', 'staff', type, data, subOptions]
]

beforeAll(async () => {
  customerId = await insertSupportUser('Customer')
  teammateId = await insertSupportUser('Teammate')
  newcomerId = await insertSupportUser('Newcomer')
  staffId = await insertSupportUser('Staff')
  orgId = await insertSupportOrg([{userId: customerId}, {userId: teammateId}, {userId: newcomerId}])
  customerToken = new AuthToken({sub: customerId, tms: []})
  staffToken = new AuthToken({sub: staffId, tms: [], rol: 'su'})
})

beforeEach(() => {
  jest.mocked(publish).mockClear()
})

afterAll(async () => {
  await cleanUpSupportSeeds()
  await pg.destroy()
})

test('a staff reply goes to each customer in the thread and to staff', async () => {
  const {threadId, threadCode} = await seedThread()
  const {messageId} = await mutate(
    addSupportMessage,
    {threadId: threadCode, content: doc('Your invoice is on its way')},
    staffToken
  )
  expect(getPublishCalls()).toEqual(
    toCustomersAndStaff('AddSupportMessagePayload', {threadId, messageId})
  )
})

test('an internal note goes to staff only', async () => {
  const {threadId, threadCode} = await seedThread()
  const {messageId} = await mutate(
    addSupportMessage,
    {threadId: threadCode, content: doc('Sales approved a discount'), isInternal: true},
    staffToken
  )
  expect(getPublishCalls()).toEqual([
    ['support', 'staff', 'AddSupportMessagePayload', {threadId, messageId}, subOptions]
  ])
})

test('an edited staff reply goes to each customer in the thread and to staff', async () => {
  const {threadId, staffReplyId} = await seedThread()
  const result = await mutate(
    updateSupportMessage,
    {messageId: SupportMessageId.join(staffReplyId), content: doc('Your invoice is fixed')},
    staffToken
  )
  expect(result).toEqual({threadId, messageId: staffReplyId})
  expect(getPublishCalls()).toEqual(
    toCustomersAndStaff('UpdateSupportMessagePayload', {threadId, messageId: staffReplyId})
  )
})

test('an edited internal note goes to staff only', async () => {
  const {threadId, internalNoteId} = await seedThread()
  await mutate(
    updateSupportMessage,
    {messageId: SupportMessageId.join(internalNoteId), content: doc('Sales raised the discount')},
    staffToken
  )
  expect(getPublishCalls()).toEqual([
    [
      'support',
      'staff',
      'UpdateSupportMessagePayload',
      {threadId, messageId: internalNoteId},
      subOptions
    ]
  ])
})

test('an edit that changes nothing publishes nothing', async () => {
  const {staffReplyId} = await seedThread()
  const edit = (text: string) =>
    mutate(
      updateSupportMessage,
      {messageId: SupportMessageId.join(staffReplyId), content: doc(text)},
      staffToken
    )
  await edit(STAFF_REPLY_TEXT)
  expect(getPublishCalls()).toHaveLength(0)
  await edit('Your invoice is fixed')
  expect(getPublishCalls()).toHaveLength(3)
  await edit('Your invoice is fixed')
  expect(getPublishCalls()).toHaveLength(3)
})

test('a repeated send within the replay window publishes nothing', async () => {
  const {threadCode} = await seedThread()
  const send = () =>
    mutate(addSupportMessage, {threadId: threadCode, content: doc('Any update?')}, customerToken)
  await send()
  expect(getPublishCalls()).toHaveLength(3)
  await send()
  expect(getPublishCalls()).toHaveLength(3)
})

test('a customer starting a thread reaches their own other tabs and staff', async () => {
  const {threadId} = await mutate(
    createSupportThread,
    {orgId, content: doc('Can we pay by invoice?')},
    customerToken
  )
  expect(getPublishCalls()).toEqual([
    ['notification', customerId, 'CreateSupportThreadPayload', {threadId}, subOptions],
    ['support', 'staff', 'CreateSupportThreadPayload', {threadId}, subOptions]
  ])
})

test('a staff-started thread reaches every billing leader and staff', async () => {
  const leaderIds = await Promise.all([insertSupportUser('LeaderA'), insertSupportUser('LeaderB')])
  const leadersOrgId = await insertSupportOrg(
    leaderIds.map((userId) => ({userId, role: 'BILLING_LEADER' as const}))
  )
  const {threadId} = await mutate(
    createSupportThread,
    {orgId: leadersOrgId, content: doc('Your trial ends Friday'), isStaffStarted: true},
    staffToken
  )
  expect(getPublishCalls()).toEqual([
    ...[...leaderIds]
      .sort()
      .map((userId) => [
        'notification',
        userId,
        'CreateSupportThreadPayload',
        {threadId},
        subOptions
      ]),
    ['support', 'staff', 'CreateSupportThreadPayload', {threadId}, subOptions]
  ])
})

test('a replayed start publishes nothing', async () => {
  const start = () =>
    mutate(createSupportThread, {orgId, content: doc('Is SSO on our plan?')}, customerToken)
  await start()
  expect(getPublishCalls()).toHaveLength(2)
  await start()
  expect(getPublishCalls()).toHaveLength(2)
})

test('resolving reaches customers and staff; resolving again publishes nothing', async () => {
  const {threadId, threadCode} = await seedThread()
  const resolve = () =>
    mutate(setSupportThreadStatus, {threadId: threadCode, status: 'resolved'}, staffToken)
  await resolve()
  expect(getPublishCalls()).toEqual(
    toCustomersAndStaff('SetSupportThreadStatusPayload', {threadId})
  )
  await resolve()
  expect(getPublishCalls()).toHaveLength(3)
})

test("marking seen reaches only the viewer's own tabs", async () => {
  const {threadId, threadCode, staffReplyId} = await seedThread()
  await mutate(
    setSupportThreadSeen,
    {threadId: threadCode, messageId: SupportMessageId.join(staffReplyId)},
    customerToken
  )
  expect(getPublishCalls()).toEqual([
    ['notification', customerId, 'SetSupportThreadSeenPayload', {threadId}, subOptions]
  ])
})

test('adding someone reaches every customer in the thread, the new one included, and staff; adding them again publishes nothing', async () => {
  const {threadId, threadCode} = await seedThread()
  const add = () =>
    mutate(addSupportThreadMember, {threadId: threadCode, userId: newcomerId}, customerToken)
  await add()
  const data = {threadId}
  expect(getPublishCalls()).toEqual([
    ['notification', customerId, 'AddSupportThreadMemberPayload', data, subOptions],
    ['notification', teammateId, 'AddSupportThreadMemberPayload', data, subOptions],
    ['notification', newcomerId, 'AddSupportThreadMemberPayload', data, subOptions],
    ['support', 'staff', 'AddSupportThreadMemberPayload', data, subOptions]
  ])
  await add()
  expect(getPublishCalls()).toHaveLength(4)
})
