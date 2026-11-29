import ms from 'ms'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import {FEATURE_FLAGS, type FeatureFlag, type FeatureFlagName} from '../../utils/featureFlags'
import getWhatsNewForUser from '../getWhatsNewForUser'
import type {WhatsNewEntryDefinition} from '../WhatsNewEntryDefinition'
import fixtureEntry from './fixtures/fixtureEntry'

jest.mock('../whatsNewEntries', () => ({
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
const viewerId = `whatsNewViewer${suffix}`
const otherId = `whatsNewOther${suffix}`
const outsiderId = `whatsNewOutsider${suffix}`
const orgId = `whatsNewOrg${suffix}`
const teamId = `whatsNewTeam${suffix}`

const daysAgo = (days: number) => new Date(Date.now() - ms(`${days}d`))
const jumpedAt = daysAgo(2)

const visibilityEntries: WhatsNewEntryDefinition[] = [
  {...fixtureEntry, id: 'visibilityFresh'},
  {...fixtureEntry, id: 'visibilityArchived'},
  {...fixtureEntry, id: 'visibilityReadLongAgo'},
  {...fixtureEntry, id: 'visibilityUndelivered'},
  {...fixtureEntry, id: 'visibilityRecent'},
  {...fixtureEntry, id: 'visibilityGated', needs: gatingFlag.featureName},
  {...fixtureEntry, id: 'visibilityJumpOlder'},
  {...fixtureEntry, id: 'visibilityJumpNewer'}
]

let mockEntries = visibilityEntries
let mockScope: FeatureFlag['scope'] = 'User'

const deliveredAtById = {
  visibilityFresh: daysAgo(10),
  visibilityArchived: daysAgo(40),
  visibilityReadLongAgo: daysAgo(40),
  visibilityRecent: daysAgo(1),
  visibilityGated: daysAgo(1),
  visibilityJumpOlder: jumpedAt,
  visibilityJumpNewer: jumpedAt
}

const deliveredIds = visibilityEntries.map(({id}) => id)

let dataLoader: ReturnType<typeof getNewDataLoader>

const idsFor = async (userId: string) =>
  (await getWhatsNewForUser(userId, dataLoader)).map(({entry}) => entry.id)

const removeFlagOwners = async () => {
  await pg.deleteFrom('FeatureFlagOwner').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('FeatureFlagOwner').where('teamId', '=', teamId).execute()
  await pg.deleteFrom('FeatureFlagOwner').where('userId', '=', viewerId).execute()
}

const findFor = async (userId: string, entryId: string) =>
  (await getWhatsNewForUser(userId, dataLoader)).find(({entry}) => entry.id === entryId)

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [viewerId, otherId, outsiderId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: id
      }))
    )
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Whats New Org'}).execute()
  await pg
    .insertInto('OrganizationUser')
    .values(
      [viewerId, otherId].map((userId) => ({
        id: `${orgId}:${userId}`,
        orgId,
        userId,
        role: null
      }))
    )
    .execute()
  await pg.insertInto('Team').values({id: teamId, name: 'Whats New Team', orgId}).execute()
  await pg
    .insertInto('TeamMember')
    .values({id: TeamMemberId.join(teamId, viewerId), teamId, userId: viewerId})
    .execute()
  await pg
    .insertInto('WhatsNewEntry')
    .values(Object.entries(deliveredAtById).map(([id, deliveredAt]) => ({id, deliveredAt})))
    .execute()
  await pg
    .insertInto('WhatsNewRead')
    .values({userId: viewerId, entryId: 'visibilityReadLongAgo', readAt: daysAgo(35)})
    .execute()
})

beforeEach(() => {
  mockScope = 'User'
  dataLoader = getNewDataLoader('getWhatsNewForUser.test')
})

afterEach(async () => {
  dataLoader.dispose()
  await removeFlagOwners()
})

afterAll(async () => {
  await pg.deleteFrom('WhatsNewEntry').where('id', 'in', deliveredIds).execute()
  await removeFlagOwners()
  await pg.deleteFrom('TeamMember').where('teamId', '=', teamId).execute()
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('OrganizationUser').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', [viewerId, otherId, outsiderId]).execute()
  await pg.destroy()
})

test('someone who signs up after delivery sees an unread entry for its remaining days', async () => {
  const fresh = await findFor(viewerId, 'visibilityFresh')
  expect(fresh).toBeDefined()
  expect(fresh!.readAt).toBeNull()
  expect(fresh!.deliveredAt.getTime()).toBe(deliveredAtById.visibilityFresh.getTime())
  expect(fresh!.expiresAt.getTime()).toBe(fresh!.deliveredAt.getTime() + ms('30d'))
})

test('an entry nobody opened is archived at expiry, and one they opened stays for History', async () => {
  const viewerIds = await idsFor(viewerId)
  expect(viewerIds).toContain('visibilityReadLongAgo')
  expect(viewerIds).not.toContain('visibilityArchived')
  expect(await idsFor(otherId)).not.toContain('visibilityReadLongAgo')
})

test('an entry this deployment never got is hidden', async () => {
  expect(await idsFor(viewerId)).not.toContain('visibilityUndelivered')
})

const gateCases: {
  scope: FeatureFlag['scope']
  owner: {userId: string} | {teamId: string} | {orgId: string}
  showsGatedTo: string[]
  hidesGatedFrom: string[]
}[] = [
  {
    scope: 'User',
    owner: {userId: viewerId},
    showsGatedTo: [viewerId],
    hidesGatedFrom: [otherId, outsiderId]
  },
  {
    scope: 'Team',
    owner: {teamId},
    showsGatedTo: [viewerId],
    hidesGatedFrom: [otherId, outsiderId]
  },
  {
    scope: 'Organization',
    owner: {orgId},
    showsGatedTo: [viewerId, otherId],
    hidesGatedFrom: [outsiderId]
  }
]

test.each(gateCases)(
  'needs checks a flag whose scope is $scope',
  async ({scope, owner, showsGatedTo, hidesGatedFrom}) => {
    mockScope = scope
    await pg
      .insertInto('FeatureFlagOwner')
      .values({featureName: gatingFlag.featureName, ...owner})
      .execute()
    for (const userId of showsGatedTo) {
      expect(await idsFor(userId)).toContain('visibilityGated')
    }
    for (const userId of hidesGatedFrom) {
      expect(await idsFor(userId)).not.toContain('visibilityGated')
    }
  }
)

test('needs hides an entry from everyone while no one has the flag', async () => {
  for (const userId of [viewerId, otherId, outsiderId]) {
    expect(await idsFor(userId)).not.toContain('visibilityGated')
  }
})

test('read state is per person', async () => {
  await pg
    .insertInto('WhatsNewRead')
    .values({userId: viewerId, entryId: 'visibilityRecent'})
    .execute()
  const viewerEntry = await findFor(viewerId, 'visibilityRecent')
  const otherEntry = await findFor(otherId, 'visibilityRecent')
  expect(viewerEntry!.readAt).not.toBeNull()
  expect(otherEntry!.readAt).toBeNull()
})

test('entries delivered together sort by registry position, newest first', async () => {
  const ids = await idsFor(viewerId)
  expect(ids.indexOf('visibilityJumpNewer')).toBeGreaterThan(-1)
  expect(ids.indexOf('visibilityJumpNewer')).toBeLessThan(ids.indexOf('visibilityJumpOlder'))
  expect(ids.indexOf('visibilityRecent')).toBeGreaterThan(-1)
  expect(ids.indexOf('visibilityRecent')).toBeLessThan(ids.indexOf('visibilityFresh'))
})

test('an empty registry shows nothing', async () => {
  mockEntries = []
  const getLoader = jest.spyOn(dataLoader, 'get')
  try {
    expect(await getWhatsNewForUser(viewerId, dataLoader)).toEqual([])
    expect(getLoader).not.toHaveBeenCalled()
  } finally {
    mockEntries = visibilityEntries
  }
})
