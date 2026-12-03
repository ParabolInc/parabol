import type {GraphQLResolveInfo} from 'graphql'
import ms from 'ms'
import WhatsNewEntryId from 'parabol-client/shared/gqlIds/WhatsNewEntryId'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import publish from '../../../../utils/publish'
import fixtureEntry from '../../../../whatsNew/__tests__/fixtures/fixtureEntry'
import type {UserWhatsNewEntry} from '../../../../whatsNew/getWhatsNewForUser'
import type {WhatsNewEntryDefinition} from '../../../../whatsNew/WhatsNewEntryDefinition'
import type {GQLContext} from '../../../graphql'
import type {MutationMarkWhatsNewReadArgs, ResolverFn} from '../../resolverTypes'
import MarkWhatsNewReadPayload, {
  type MarkWhatsNewReadPayloadSource
} from '../../types/MarkWhatsNewReadPayload'
import markWhatsNewRead from '../markWhatsNewRead'

jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))

jest.mock('../../../../whatsNew/whatsNewEntries', () => ({
  __esModule: true,
  get default() {
    return mockEntries
  }
}))

const pg = getKysely()
const viewerId = `markWhatsNewReadViewer|${generateUID()}`
const info = {} as GraphQLResolveInfo
const authToken = new AuthToken({sub: viewerId, tms: []})

const daysAgo = (days: number) => new Date(Date.now() - ms(`${days}d`))

const mockEntries: WhatsNewEntryDefinition[] = [
  {...fixtureEntry, id: 'markReadOpen'},
  {...fixtureEntry, id: 'markReadUnprefixed'},
  {...fixtureEntry, id: 'markReadArchived', expiresInDays: 30},
  {...fixtureEntry, id: 'markReadUndelivered'}
]

const deliveredAtById = {
  markReadOpen: daysAgo(1),
  markReadUnprefixed: daysAgo(1),
  markReadArchived: daysAgo(40)
}

const resolve = markWhatsNewRead as ResolverFn<
  MarkWhatsNewReadPayloadSource,
  {},
  Pick<GQLContext, 'authToken' | 'dataLoader' | 'socketId'>,
  MutationMarkWhatsNewReadArgs
>

const resolveWhatsNewEntry = MarkWhatsNewReadPayload.whatsNewEntry as ResolverFn<
  UserWhatsNewEntry,
  MarkWhatsNewReadPayloadSource,
  Pick<GQLContext, 'dataLoader'>,
  {}
>

const mark = async (entryId: string) => {
  const dataLoader = getNewDataLoader('markWhatsNewRead.test')
  try {
    return await resolve({}, {entryId}, {authToken, dataLoader, socketId: 'socket1'}, info)
  } finally {
    dataLoader.dispose()
  }
}

const readRowsFor = (entryId: string) =>
  pg
    .selectFrom('WhatsNewRead')
    .selectAll()
    .where('userId', '=', viewerId)
    .where('entryId', '=', WhatsNewEntryId.split(entryId) ?? entryId)
    .execute()

const readRows = () => readRowsFor('WhatsNew:markReadOpen')

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values({
      id: viewerId,
      email: `${viewerId}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: viewerId
    })
    .execute()
  await pg
    .insertInto('WhatsNewEntry')
    .values(Object.entries(deliveredAtById).map(([id, deliveredAt]) => ({id, deliveredAt})))
    .execute()
})

afterAll(async () => {
  await pg.deleteFrom('WhatsNewEntry').where('id', 'in', Object.keys(deliveredAtById)).execute()
  await pg.deleteFrom('WhatsNewRead').where('userId', '=', viewerId).execute()
  await pg.deleteFrom('User').where('id', '=', viewerId).execute()
  await pg.destroy()
})

test("opening an entry marks it read and tells the viewer's other tabs", async () => {
  const dataLoader = getNewDataLoader('markWhatsNewRead.test')
  try {
    const payload = await resolve(
      {},
      {entryId: 'WhatsNew:markReadOpen'},
      {authToken, dataLoader, socketId: 'socket1'},
      info
    )
    expect(payload).toEqual({userId: viewerId, entryId: 'markReadOpen'})
    expect(await readRows()).toHaveLength(1)
    expect(publish).toHaveBeenCalledWith(
      SubscriptionChannel.NOTIFICATION,
      viewerId,
      'MarkWhatsNewReadPayload',
      payload,
      expect.objectContaining({mutatorId: 'socket1', operationId: expect.anything()})
    )
    const entry = await resolveWhatsNewEntry(payload, {}, {dataLoader}, info)
    expect(entry.readAt).not.toBeNull()
    expect(entry.entry.id).toBe('markReadOpen')
  } finally {
    dataLoader.dispose()
  }
})

test('a replayed or two-tab mark keeps one row and the first read time', async () => {
  await mark('WhatsNew:markReadOpen')
  const [firstRow] = await readRows()
  await mark('WhatsNew:markReadOpen')
  await Promise.all([mark('WhatsNew:markReadOpen'), mark('WhatsNew:markReadOpen')])
  const rows = await readRows()
  expect(rows).toHaveLength(1)
  expect(rows[0]!.readAt).toEqual(firstRow!.readAt)
})

test.each([
  'WhatsNew:markReadArchived',
  'WhatsNew:markReadUndelivered',
  'WhatsNew:noSuchEntry',
  'markReadUnprefixed'
])('refuses %s without writing or publishing', async (entryId) => {
  await expect(mark(entryId)).rejects.toMatchObject({extensions: {code: 'NOT_FOUND'}})
  expect(await readRowsFor(entryId)).toHaveLength(0)
  expect(publish).not.toHaveBeenCalled()
})
