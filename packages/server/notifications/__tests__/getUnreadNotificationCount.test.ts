import ms from 'ms'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import {FEATURE_FLAGS, type FeatureFlag, type FeatureFlagName} from '../../utils/featureFlags'
import fixtureEntry from '../../whatsNew/__tests__/fixtures/fixtureEntry'
import type {WhatsNewEntryDefinition} from '../../whatsNew/WhatsNewEntryDefinition'
import getUnreadNotificationCount from '../getUnreadNotificationCount'

jest.mock('../../whatsNew/whatsNewEntries', () => ({
  __esModule: true,
  get default() {
    return mockEntries
  }
}))

jest.mock('../../utils/featureFlags', () => {
  const actual = jest.requireActual<typeof import('../../utils/featureFlags')>(
    '../../utils/featureFlags'
  )
  return {
    ...actual,
    getFeatureFlag: (featureName: FeatureFlagName) => ({
      ...actual.getFeatureFlag(featureName),
      scope: mockScope,
      expiresAt: new Date('2099-01-01')
    })
  }
})

const gatingFlag = Object.values(FEATURE_FLAGS)[0]
if (!gatingFlag) throw new Error('These tests need at least one registered feature flag')

const pg = getKysely()
const suffix = generateUID()
const mockScope: FeatureFlag['scope'] = 'User'

const daysAgo = (days: number) => new Date(Date.now() - ms(`${days}d`))

let mockEntries: WhatsNewEntryDefinition[] = []
let dataLoader: ReturnType<typeof getNewDataLoader>
const insertedUserIds: string[] = []
const deliveredEntryIds: string[] = []

const entryFor = (slug: string, overrides?: Partial<WhatsNewEntryDefinition>) => ({
  ...fixtureEntry,
  id: `unreadCount${slug}`,
  ...overrides
})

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

beforeEach(() => {
  mockEntries = []
  dataLoader = getNewDataLoader('getUnreadNotificationCount.test')
})

afterEach(() => {
  dataLoader.dispose()
})

afterAll(async () => {
  if (deliveredEntryIds.length > 0) {
    await pg.deleteFrom('WhatsNewEntry').where('id', 'in', deliveredEntryIds).execute()
  }
  if (insertedUserIds.length > 0) {
    await pg.deleteFrom('User').where('id', 'in', insertedUserIds).execute()
  }
  await pg.destroy()
})

test('unread entries add to unread notifications', async () => {
  const viewerId = await insertViewerWithTwoUnreadNotifications('UnreadEntry')
  const unreadEntry = entryFor('Unread')
  mockEntries = [unreadEntry]
  await deliver(unreadEntry.id, daysAgo(1))

  expect(await countFor(viewerId)).toBe(3)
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

test('a read entry adds nothing', async () => {
  const viewerId = await insertViewerWithTwoUnreadNotifications('ReadEntry')
  const readEntry = entryFor('Read')
  mockEntries = [readEntry]
  await deliver(readEntry.id, daysAgo(1))
  await markRead(viewerId, readEntry.id)

  expect(await countFor(viewerId)).toBe(2)
})

test('an entry past its expiry that was never read adds nothing', async () => {
  const viewerId = await insertViewerWithTwoUnreadNotifications('ExpiredEntry')
  const expiredEntry = entryFor('Expired', {expiresInDays: 30})
  mockEntries = [expiredEntry]
  await deliver(expiredEntry.id, daysAgo(40))

  expect(await countFor(viewerId)).toBe(2)
})

test('an undelivered entry adds nothing', async () => {
  const viewerId = await insertViewerWithTwoUnreadNotifications('UndeliveredEntry')
  mockEntries = [entryFor('Undelivered')]

  expect(await countFor(viewerId)).toBe(2)
})

test('an entry needing a flag the viewer lacks adds nothing', async () => {
  const viewerId = await insertViewerWithTwoUnreadNotifications('GatedEntry')
  const gatedEntry = entryFor('Gated', {needs: gatingFlag.featureName})
  mockEntries = [gatedEntry]
  await deliver(gatedEntry.id, daysAgo(1))

  expect(await countFor(viewerId)).toBe(2)
})

test('with no entries the count is the notifications alone', async () => {
  const viewerId = await insertViewerWithTwoUnreadNotifications('NoEntries')

  expect(await countFor(viewerId)).toBe(2)
})
