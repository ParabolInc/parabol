import ms from 'ms'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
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
  const scopesByFeatureName = {
    SCIM: 'User',
    Databases: 'Team',
    ConfluenceExport: 'Organization'
  } as const
  return {
    ...actual,
    getFeatureFlag: (featureName: keyof typeof scopesByFeatureName) => ({
      ...actual.getFeatureFlag(featureName),
      scope: scopesByFeatureName[featureName],
      expiresAt: new Date('2099-01-01')
    })
  }
})

const pg = getKysely()
const suffix = generateUID()
const viewerId = `whatsNewViewer${suffix}`
const otherId = `whatsNewOther${suffix}`
const orgId = `whatsNewOrg${suffix}`
const teamId = `whatsNewTeam${suffix}`

const daysAgo = (days: number) => new Date(Date.now() - ms(`${days}d`))
const jumpedAt = daysAgo(2)

const visibilityEntries: WhatsNewEntryDefinition[] = [
  {...fixtureEntry, id: 'visibilityFresh'},
  {...fixtureEntry, id: 'visibilityArchived'},
  {...fixtureEntry, id: 'visibilityReadLongAgo'},
  {...fixtureEntry, id: 'visibilityUndelivered'},
  {...fixtureEntry, id: 'visibilityUserGated', needs: 'SCIM'},
  {...fixtureEntry, id: 'visibilityTeamGated', needs: 'Databases'},
  {...fixtureEntry, id: 'visibilityOrgGated', needs: 'ConfluenceExport'},
  {...fixtureEntry, id: 'visibilityJumpOlder'},
  {...fixtureEntry, id: 'visibilityJumpNewer'}
]

let mockEntries = visibilityEntries

const deliveredAtById = {
  visibilityFresh: daysAgo(10),
  visibilityArchived: daysAgo(40),
  visibilityReadLongAgo: daysAgo(40),
  visibilityUserGated: daysAgo(1),
  visibilityTeamGated: daysAgo(1),
  visibilityOrgGated: daysAgo(1),
  visibilityJumpOlder: jumpedAt,
  visibilityJumpNewer: jumpedAt
}

const deliveredIds = visibilityEntries.map(({id}) => id)

let dataLoader: ReturnType<typeof getNewDataLoader>

const idsFor = async (userId: string) =>
  (await getWhatsNewForUser(userId, dataLoader)).map(({entry}) => entry.id)

const findFor = async (userId: string, entryId: string) =>
  (await getWhatsNewForUser(userId, dataLoader)).find(({entry}) => entry.id === entryId)

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [viewerId, otherId].map((id) => ({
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
    .insertInto('FeatureFlagOwner')
    .values([
      {featureName: 'SCIM', userId: viewerId},
      {featureName: 'Databases', teamId},
      {featureName: 'ConfluenceExport', orgId}
    ])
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
  dataLoader = getNewDataLoader('getWhatsNewForUser.test')
})

afterEach(() => {
  dataLoader.dispose()
})

afterAll(async () => {
  await pg.deleteFrom('WhatsNewEntry').where('id', 'in', deliveredIds).execute()
  await pg.deleteFrom('FeatureFlagOwner').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('FeatureFlagOwner').where('teamId', '=', teamId).execute()
  await pg.deleteFrom('FeatureFlagOwner').where('userId', '=', viewerId).execute()
  await pg.deleteFrom('TeamMember').where('teamId', '=', teamId).execute()
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('OrganizationUser').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', [viewerId, otherId]).execute()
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

test('needs checks the flag at its own scope', async () => {
  expect(await idsFor(viewerId)).toEqual(
    expect.arrayContaining(['visibilityUserGated', 'visibilityTeamGated', 'visibilityOrgGated'])
  )
  const otherIds = await idsFor(otherId)
  expect(otherIds).toContain('visibilityOrgGated')
  expect(otherIds).not.toContain('visibilityUserGated')
  expect(otherIds).not.toContain('visibilityTeamGated')
})

test('read state is per person', async () => {
  await pg
    .insertInto('WhatsNewRead')
    .values({userId: viewerId, entryId: 'visibilityOrgGated'})
    .execute()
  const viewerOrgGated = await findFor(viewerId, 'visibilityOrgGated')
  const otherOrgGated = await findFor(otherId, 'visibilityOrgGated')
  expect(viewerOrgGated!.readAt).not.toBeNull()
  expect(otherOrgGated!.readAt).toBeNull()
})

test('entries delivered together sort by registry position, newest first', async () => {
  const ids = await idsFor(viewerId)
  expect(ids.indexOf('visibilityJumpNewer')).toBeGreaterThan(-1)
  expect(ids.indexOf('visibilityJumpNewer')).toBeLessThan(ids.indexOf('visibilityJumpOlder'))
  expect(ids.indexOf('visibilityUserGated')).toBeLessThan(ids.indexOf('visibilityFresh'))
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
