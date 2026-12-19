import ms from 'ms'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import {
  cleanUpSupportSeeds,
  insertSupportOrg,
  insertSupportUser,
  seedSupportThread
} from '../../support/__tests__/supportSeed'
import markSupportThreadSeen from '../../support/markSupportThreadSeen'
import fixtureEntry from '../../whatsNew/__tests__/fixtures/fixtureEntry'
import type {WhatsNewEntryDefinition} from '../../whatsNew/WhatsNewEntryDefinition'
import getUnreadNotificationCount from '../getUnreadNotificationCount'

jest.mock('../../whatsNew/whatsNewEntries', () => ({
  __esModule: true,
  get default() {
    return mockEntries
  }
}))

const pg = getKysely()
const suffix = generateUID()
const originalSupportChatEnabled = process.env.SUPPORT_CHAT_ENABLED

const daysAgo = (days: number) => new Date(Date.now() - ms(`${days}d`))

let mockEntries: WhatsNewEntryDefinition[] = []
let dataLoader: ReturnType<typeof getNewDataLoader>
const insertedUserIds: string[] = []
const deliveredEntryIds: string[] = []

const entryFor = (slug: string) => ({...fixtureEntry, id: `unreadCount${slug}`})

const insertViewerWithTwoUnreadNotifications = async (label: string) => {
  const viewerId = `unreadCountViewer${label}${suffix}`
  await pg
    .insertInto('User')
    .values({
      id: viewerId,
      email: `${viewerId}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: viewerId
    })
    .execute()
  insertedUserIds.push(viewerId)
  await pg
    .insertInto('Notification')
    .values(
      Array.from({length: 2}, () => ({
        id: generateUID(),
        userId: viewerId,
        type: 'TEAM_ARCHIVED' as const,
        status: 'UNREAD' as const
      }))
    )
    .execute()
  return viewerId
}

const deliver = async (entryId: string, deliveredAt: Date) => {
  await pg
    .insertInto('WhatsNewEntry')
    .values({id: entryId, deliveredAt})
    .onConflict((oc) => oc.column('id').doUpdateSet({deliveredAt}))
    .execute()
  deliveredEntryIds.push(entryId)
}

const markRead = (userId: string, entryId: string) =>
  pg.insertInto('WhatsNewRead').values({userId, entryId}).execute()

const countFor = (viewerId: string) => getUnreadNotificationCount(viewerId, [], dataLoader)

const countWithSupportFor = async (viewerId: string) => {
  const freshDataLoader = getNewDataLoader('getUnreadNotificationCount.test')
  try {
    return await getUnreadNotificationCount(viewerId, [], freshDataLoader, true)
  } finally {
    freshDataLoader.dispose()
  }
}

beforeEach(() => {
  mockEntries = []
  dataLoader = getNewDataLoader('getUnreadNotificationCount.test')
})

afterEach(() => {
  dataLoader.dispose()
})

afterAll(async () => {
  if (originalSupportChatEnabled === undefined) delete process.env.SUPPORT_CHAT_ENABLED
  else process.env.SUPPORT_CHAT_ENABLED = originalSupportChatEnabled
  await cleanUpSupportSeeds()
  if (deliveredEntryIds.length > 0) {
    await pg.deleteFrom('WhatsNewEntry').where('id', 'in', deliveredEntryIds).execute()
  }
  if (insertedUserIds.length > 0) {
    await pg.deleteFrom('User').where('id', 'in', insertedUserIds).execute()
  }
  await pg.destroy()
})

test('each unread entry adds one', async () => {
  const viewerId = await insertViewerWithTwoUnreadNotifications('EachEntry')
  const firstUnreadEntry = entryFor('EachFirstUnread')
  const secondUnreadEntry = entryFor('EachSecondUnread')
  const readEntry = entryFor('EachRead')
  mockEntries = [firstUnreadEntry, secondUnreadEntry, readEntry]
  await deliver(firstUnreadEntry.id, daysAgo(1))
  await deliver(secondUnreadEntry.id, daysAgo(2))
  await deliver(readEntry.id, daysAgo(3))
  await markRead(viewerId, readEntry.id)

  expect(await countFor(viewerId)).toBe(4)
})

describe('support messages', () => {
  beforeEach(() => {
    process.env.SUPPORT_CHAT_ENABLED = 'true'
  })

  const seedSupportViewer = async (label: string) => {
    const viewerId = await insertViewerWithTwoUnreadNotifications(label)
    const staffId = await insertSupportUser(`${label}Staff`)
    const orgId = await insertSupportOrg([{userId: viewerId}])
    const seededThread = await seedSupportThread({orgId, customerId: viewerId, staffId})
    return {viewerId, staffId, orgId, ...seededThread}
  }

  test('unread staff messages add to the count', async () => {
    const {viewerId} = await seedSupportViewer('SupportUnread')

    expect(await countWithSupportFor(viewerId)).toBe(3)
    expect(await countFor(viewerId)).toBe(2)
  })

  test("an internal note, the viewer's own message and a seen message add nothing", async () => {
    const {viewerId, threadId, staffReplyId} = await seedSupportViewer('SupportNotCounted')
    await pg
      .updateTable('SupportThreadMember')
      .set({lastSeenAt: null})
      .where('threadId', '=', threadId)
      .where('userId', '=', viewerId)
      .execute()

    expect(await countWithSupportFor(viewerId)).toBe(3)

    const {createdAt: staffReplyCreatedAt} = await pg
      .selectFrom('SupportMessage')
      .select('createdAt')
      .where('id', '=', staffReplyId)
      .executeTakeFirstOrThrow()
    await markSupportThreadSeen(pg, threadId, viewerId, staffReplyCreatedAt)

    expect(await countWithSupportFor(viewerId)).toBe(2)
  })

  test("a resolved conversation's unread reply still counts", async () => {
    const {viewerId, staffId, threadId} = await seedSupportViewer('SupportResolved')
    await pg
      .updateTable('SupportThread')
      .set({status: 'resolved', resolvedAt: new Date(), resolvedBy: staffId})
      .where('id', '=', threadId)
      .execute()

    expect(await countWithSupportFor(viewerId)).toBe(3)
  })

  test('every conversation the viewer is in adds its own unread replies', async () => {
    const {viewerId, staffId, orgId} = await seedSupportViewer('SupportTwoThreads')
    await seedSupportThread({orgId, customerId: viewerId, staffId})

    expect(await countWithSupportFor(viewerId)).toBe(4)
  })

  test('a staffed thread, a left org and chat off add nothing', async () => {
    const staffViewerId = await insertViewerWithTwoUnreadNotifications('SupportStaffViewer')
    const customerId = await insertSupportUser('StaffedCustomer')
    const customerOrgId = await insertSupportOrg([{userId: customerId}])
    const {threadId: staffedThreadId} = await seedSupportThread({
      orgId: customerOrgId,
      customerId,
      staffId: staffViewerId
    })
    await pg
      .updateTable('SupportThreadMember')
      .set({lastSeenAt: null})
      .where('threadId', '=', staffedThreadId)
      .where('userId', '=', staffViewerId)
      .execute()
    expect(await countWithSupportFor(staffViewerId)).toBe(2)

    const leaverId = await insertViewerWithTwoUnreadNotifications('SupportLeaver')
    const leaverStaffId = await insertSupportUser('LeaverStaff')
    const leftOrgId = await insertSupportOrg([{userId: leaverId, removedAt: new Date()}])
    await seedSupportThread({orgId: leftOrgId, customerId: leaverId, staffId: leaverStaffId})
    expect(await countWithSupportFor(leaverId)).toBe(2)

    const {viewerId: chatViewerId} = await seedSupportViewer('SupportChatOff')
    expect(await countWithSupportFor(chatViewerId)).toBe(3)
    delete process.env.SUPPORT_CHAT_ENABLED
    expect(await countWithSupportFor(chatViewerId)).toBe(2)
  })
})
