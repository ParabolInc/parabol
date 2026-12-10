import getKysely from '../../../../postgres/getKysely'
import {decodeKeysetCursor} from '../../../../postgres/queries/keysetCursor'
import {
  cleanUpSupportSeeds,
  insertSupportOrg,
  insertSupportUser,
  seedSupportThread
} from '../../../../support/__tests__/supportSeed'
import SupportThreadId from '../../../../support/SupportThreadId'
import {insertNotification, readEveryPage, readHistory, typenameOf} from './historyTestHelpers'

const pg = getKysely()
const originalSupportChatEnabled = process.env.SUPPORT_CHAT_ENABLED

const at09 = new Date('2026-12-08T09:00:00.000Z')
const at10 = new Date('2026-12-08T10:00:00.000Z')
const at11 = new Date('2026-12-08T11:00:00.000Z')
const at12 = new Date('2026-12-08T12:00:00.000Z')

const setLastMessageAt = (threadId: number, lastMessageAt: Date) =>
  pg.updateTable('SupportThread').set({lastMessageAt}).where('id', '=', threadId).execute()

const seedThreadAt = async (
  participants: {orgId: string; customerId: string; staffId: string},
  lastMessageAt: Date
) => {
  const {threadId} = await seedSupportThread(participants)
  await setLastMessageAt(threadId, lastMessageAt)
  return SupportThreadId.join(threadId)
}

const seedParticipants = async () => {
  const [customerId, staffId] = await Promise.all([
    insertSupportUser('HistoryCustomer'),
    insertSupportUser('HistoryStaff')
  ])
  const orgId = await insertSupportOrg([{userId: customerId}])
  return {customerId, staffId, orgId}
}

beforeEach(() => {
  process.env.SUPPORT_CHAT_ENABLED = 'true'
})

afterEach(() => {
  if (originalSupportChatEnabled === undefined) delete process.env.SUPPORT_CHAT_ENABLED
  else process.env.SUPPORT_CHAT_ENABLED = originalSupportChatEnabled
})

afterAll(async () => {
  await cleanUpSupportSeeds()
  await pg.destroy()
})

test('a conversation sits among notifications by its latest message', async () => {
  const participants = await seedParticipants()
  const notificationAt10Id = await insertNotification(participants.customerId, at10)
  const threadId = await seedThreadAt(participants, at11)
  const notificationAt12Id = await insertNotification(participants.customerId, at12)

  const {connection, nodes, ids} = await readHistory(participants.customerId, {first: 10})

  expect(ids).toEqual([notificationAt12Id, threadId, notificationAt10Id])
  expect(await typenameOf(nodes[1]!)).toBe('SupportThread')
  expect(decodeKeysetCursor(connection.edges[1]!.cursor)).toEqual({
    createdAt: '2026-12-08T11:00:00.000000Z',
    id: threadId
  })
})

test('first: 1 pages across a conversation without gaps or repeats', async () => {
  const participants = await seedParticipants()
  const notificationAt10Id = await insertNotification(participants.customerId, at10)
  const threadAt11Id = await seedThreadAt(participants, at11)
  const notificationAt12Id = await insertNotification(participants.customerId, at12)
  const threadAt09Id = await seedThreadAt(participants, at09)

  expect(await readEveryPage(participants.customerId, 1)).toEqual([
    notificationAt12Id,
    threadAt11Id,
    notificationAt10Id,
    threadAt09Id
  ])
})

test('a cursor from a conversation row positions the SQL sources', async () => {
  const participants = await seedParticipants()
  const notificationAt10Id = await insertNotification(participants.customerId, at10)
  const threadId = await seedThreadAt(participants, at11)
  const notificationAt12Id = await insertNotification(participants.customerId, at12)

  const firstPage = await readHistory(participants.customerId, {first: 2})
  const {endCursor} = firstPage.connection.pageInfo

  expect(firstPage.ids).toEqual([notificationAt12Id, threadId])
  expect(decodeKeysetCursor(endCursor!)).toMatchObject({id: threadId})
  const secondPage = await readHistory(participants.customerId, {first: 2, after: endCursor})
  expect(secondPage.ids).toEqual([notificationAt10Id])
  expect(secondPage.connection.pageInfo.hasNextPage).toBe(false)
})

test("an organization scope keeps that org's conversations; a team scope has none", async () => {
  const [customerId, staffId] = await Promise.all([
    insertSupportUser('ScopeCustomer'),
    insertSupportUser('ScopeStaff')
  ])
  const firstOrgId = await insertSupportOrg([{userId: customerId}])
  const secondOrgId = await insertSupportOrg([{userId: customerId}])
  const firstOrgThreadId = await seedThreadAt({orgId: firstOrgId, customerId, staffId}, at11)
  const secondOrgThreadId = await seedThreadAt({orgId: secondOrgId, customerId, staffId}, at10)

  expect((await readHistory(customerId, {first: 10})).ids).toEqual([
    firstOrgThreadId,
    secondOrgThreadId
  ])
  expect((await readHistory(customerId, {first: 10, scope: {orgIds: [firstOrgId]}})).ids).toEqual([
    firstOrgThreadId
  ])
  expect((await readHistory(customerId, {first: 10, scope: {orgIds: [secondOrgId]}})).ids).toEqual([
    secondOrgThreadId
  ])
  expect(
    (await readHistory(customerId, {first: 10, scope: {teamIds: ['historySupportTeam']}})).ids
  ).toEqual([])
})

test("a stranger, a staff member's own History, and a left org list none", async () => {
  const [customerId, staffId, strangerId, leftCustomerId] = await Promise.all([
    insertSupportUser('ListedCustomer'),
    insertSupportUser('ListedStaff'),
    insertSupportUser('Stranger'),
    insertSupportUser('LeftCustomer')
  ])
  const orgId = await insertSupportOrg([
    {userId: customerId},
    {userId: leftCustomerId, removedAt: new Date()}
  ])
  const threadId = await seedThreadAt({orgId, customerId, staffId}, at11)
  await seedThreadAt({orgId, customerId: leftCustomerId, staffId}, at10)

  expect((await readHistory(customerId, {first: 10})).ids).toEqual([threadId])
  expect((await readHistory(strangerId, {first: 10})).ids).toEqual([])
  expect((await readHistory(staffId, {first: 10}, 'su')).ids).toEqual([])
  expect((await readHistory(leftCustomerId, {first: 10})).ids).toEqual([])
})

const supportScope = {supportThreads: true}

test("a supportThreads scope keeps only the viewer's conversations, from every org, and pages them", async () => {
  const [customerId, staffId] = await Promise.all([
    insertSupportUser('SupportScopeCustomer'),
    insertSupportUser('SupportScopeStaff')
  ])
  const firstOrgId = await insertSupportOrg([{userId: customerId}])
  const secondOrgId = await insertSupportOrg([{userId: customerId}])
  await insertNotification(customerId, at10)
  const firstOrgThreadId = await seedThreadAt({orgId: firstOrgId, customerId, staffId}, at11)
  const secondOrgThreadId = await seedThreadAt({orgId: secondOrgId, customerId, staffId}, at09)

  expect((await readHistory(customerId, {first: 10, scope: supportScope})).ids).toEqual([
    firstOrgThreadId,
    secondOrgThreadId
  ])
  const firstPage = await readHistory(customerId, {first: 1, scope: supportScope})
  expect(firstPage.ids).toEqual([firstOrgThreadId])
  expect(firstPage.connection.pageInfo.hasNextPage).toBe(true)
  const secondPage = await readHistory(customerId, {
    first: 1,
    after: firstPage.connection.pageInfo.endCursor,
    scope: supportScope
  })
  expect(secondPage.ids).toEqual([secondOrgThreadId])
  expect(secondPage.connection.pageInfo.hasNextPage).toBe(false)
})

test('a supportThreads scope lists none for a stranger, a staff member or a left org', async () => {
  const [customerId, staffId, strangerId, leftCustomerId] = await Promise.all([
    insertSupportUser('SupportScopeListed'),
    insertSupportUser('SupportScopeListedStaff'),
    insertSupportUser('SupportScopeStranger'),
    insertSupportUser('SupportScopeLeft')
  ])
  const orgId = await insertSupportOrg([
    {userId: customerId},
    {userId: leftCustomerId, removedAt: new Date()}
  ])
  const threadId = await seedThreadAt({orgId, customerId, staffId}, at11)
  await seedThreadAt({orgId, customerId: leftCustomerId, staffId}, at10)
  await insertNotification(strangerId, at12)

  const readSupportScope = (viewerId: string, rol: 'su' | null = null) =>
    readHistory(viewerId, {first: 10, scope: supportScope}, rol)
  expect((await readSupportScope(customerId)).ids).toEqual([threadId])
  expect((await readSupportScope(strangerId)).ids).toEqual([])
  expect((await readSupportScope(staffId, 'su')).ids).toEqual([])
  expect((await readSupportScope(leftCustomerId)).ids).toEqual([])
})

test('a supportThreads scope with SUPPORT_CHAT_ENABLED unset lists nothing', async () => {
  const participants = await seedParticipants()
  await insertNotification(participants.customerId, at10)
  await seedThreadAt(participants, at11)
  delete process.env.SUPPORT_CHAT_ENABLED

  expect(
    (await readHistory(participants.customerId, {first: 10, scope: supportScope})).ids
  ).toEqual([])
})

test('scope.supportThreads false is refused as bad input', async () => {
  const participants = await seedParticipants()

  await expect(
    readHistory(participants.customerId, {first: 10, scope: {supportThreads: false}})
  ).rejects.toMatchObject({
    message: 'scope.supportThreads must be true',
    extensions: {code: 'BAD_USER_INPUT'}
  })
})

test('with SUPPORT_CHAT_ENABLED unset there are no conversations', async () => {
  const participants = await seedParticipants()
  const notificationId = await insertNotification(participants.customerId, at10)
  await seedThreadAt(participants, at11)
  delete process.env.SUPPORT_CHAT_ENABLED

  expect((await readHistory(participants.customerId, {first: 10})).ids).toEqual([notificationId])
})
