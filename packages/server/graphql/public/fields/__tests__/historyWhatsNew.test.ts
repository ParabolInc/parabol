import type {GraphQLResolveInfo} from 'graphql'
import ms from 'ms'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import {decodeKeysetCursor} from '../../../../postgres/queries/keysetCursor'
import fixtureEntry from '../../../../whatsNew/__tests__/fixtures/fixtureEntry'
import type {UserWhatsNewEntry} from '../../../../whatsNew/getWhatsNewForUser'
import type {WhatsNewEntryDefinition} from '../../../../whatsNew/WhatsNewEntryDefinition'
import type {GQLContext} from '../../../graphql'
import type {ResolverFn, ResolversParentTypes, UserHistoryArgs} from '../../resolverTypes'
import HistoryItem, {type HistoryItemSource} from '../../types/HistoryItem'
import WhatsNewEntry from '../../types/WhatsNewEntry'
import {history} from '../history'

jest.mock('../../../../whatsNew/whatsNewEntries', () => ({
  __esModule: true,
  get default() {
    return mockEntries
  }
}))

const pg = getKysely()
const info = {} as GraphQLResolveInfo
const viewerIds: string[] = []

const minutesAgo = (minutes: number) => new Date(Date.now() - ms(`${minutes}m`))
const daysAgo = (days: number) => new Date(Date.now() - ms(`${days}d`))

const longSlug = `historyEntryLong${'x'.repeat(84)}`

const deliveredAtBySlug: Record<string, Date> = {
  historyEntryJoin: minutesAgo(60),
  historyEntryTie: minutesAgo(120),
  [longSlug]: minutesAgo(180),
  historyEntryExpiredRead: daysAgo(40),
  historyEntryExpiredUnread: daysAgo(40)
}

let mockEntries: WhatsNewEntryDefinition[] = []

const registerEntries = (...slugs: string[]) => {
  mockEntries = slugs.map((id) => ({...fixtureEntry, id, expiresInDays: 30}))
}

const resolveHistory = history as ResolverFn<
  ResolversParentTypes['HistoryConnection'],
  {},
  Pick<GQLContext, 'authToken' | 'dataLoader'>,
  UserHistoryArgs
>

const resolveWhatsNewEntryId = WhatsNewEntry.id as ResolverFn<string, UserWhatsNewEntry, {}, {}>

const typenameOf = async (node: HistoryItemSource) => {
  const resolver = HistoryItem.__resolveType
  if (typeof resolver !== 'function') throw new Error('resolver must be a function')
  return resolver(node, {} as unknown as GQLContext, info)
}

const graphqlIdOf = async (node: HistoryItemSource) =>
  node.historySource === 'whatsNew' ? resolveWhatsNewEntryId(node, {}, {}, info) : String(node.id)

const insertViewer = async () => {
  const id = `historyWhatsNewViewer|${generateUID()}`
  await pg
    .insertInto('User')
    .values({
      id,
      email: `${id}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: 'History Viewer'
    })
    .execute()
  viewerIds.push(id)
  return id
}

const insertNotification = async (userId: string, createdAt: Date, id = generateUID()) => {
  await pg.insertInto('Notification').values({id, userId, createdAt, type: 'KICKED_OUT'}).execute()
  return id
}

const readHistory = async (viewerId: string, args: UserHistoryArgs) => {
  const dataLoader = getNewDataLoader('historyWhatsNew.test')
  try {
    const authToken = new AuthToken({sub: viewerId, tms: []})
    const connection = await resolveHistory({}, args, {authToken, dataLoader}, info)
    const nodes = connection.edges.map(({node}) => node!)
    return {connection, nodes, ids: await Promise.all(nodes.map(graphqlIdOf))}
  } finally {
    dataLoader.dispose()
  }
}

const readEveryPage = async (viewerId: string, first: number) => {
  const ids: string[] = []
  let after: string | null = null
  for (let pageCount = 0; pageCount < 10; pageCount++) {
    const page: Awaited<ReturnType<typeof readHistory>> = await readHistory(viewerId, {
      first,
      after
    })
    ids.push(...page.ids)
    if (!page.connection.pageInfo.hasNextPage) break
    after = page.connection.pageInfo.endCursor ?? null
  }
  return ids
}

beforeAll(async () => {
  await pg
    .insertInto('WhatsNewEntry')
    .values(Object.entries(deliveredAtBySlug).map(([id, deliveredAt]) => ({id, deliveredAt})))
    .onConflict((oc) =>
      oc.column('id').doUpdateSet((eb) => ({deliveredAt: eb.ref('excluded.deliveredAt')}))
    )
    .execute()
})

afterAll(async () => {
  await pg.deleteFrom('WhatsNewEntry').where('id', 'in', Object.keys(deliveredAtBySlug)).execute()
  if (viewerIds.length > 0) await pg.deleteFrom('User').where('id', 'in', viewerIds).execute()
  await pg.destroy()
})

test('entries join History newest first among notifications', async () => {
  registerEntries('historyEntryJoin')
  const viewerId = await insertViewer()
  const newerId = await insertNotification(viewerId, minutesAgo(30))
  const olderId = await insertNotification(viewerId, minutesAgo(90))

  const {nodes, ids} = await readHistory(viewerId, {first: 10})

  expect(ids).toEqual([newerId, 'WhatsNew:historyEntryJoin', olderId])
  expect(await typenameOf(nodes[1]!)).toBe('WhatsNewEntry')
})

test('a read entry stays in History after it expires, and one that expired unread does not', async () => {
  registerEntries('historyEntryExpiredRead', 'historyEntryExpiredUnread')
  const viewerId = await insertViewer()
  await pg
    .insertInto('WhatsNewRead')
    .values({userId: viewerId, entryId: 'historyEntryExpiredRead', readAt: daysAgo(39)})
    .execute()

  const {ids} = await readHistory(viewerId, {first: 10})

  expect(ids).toEqual(['WhatsNew:historyEntryExpiredRead'])
})

test('paging one at a time passes through an entry once', async () => {
  registerEntries('historyEntryJoin')
  const viewerId = await insertViewer()
  const newerId = await insertNotification(viewerId, minutesAgo(30))
  const olderId = await insertNotification(viewerId, minutesAgo(90))

  expect(await readEveryPage(viewerId, 1)).toEqual([newerId, 'WhatsNew:historyEntryJoin', olderId])
})

test('an entry and a notification at the same moment page by id', async () => {
  registerEntries('historyEntryTie')
  const viewerId = await insertViewer()
  const deliveredAt = deliveredAtBySlug.historyEntryTie!
  const suffix = generateUID()
  const sortsAfterSlugId = await insertNotification(
    viewerId,
    deliveredAt,
    `historyEntryTiz${suffix}`
  )
  const sortsBeforeSlugId = await insertNotification(
    viewerId,
    deliveredAt,
    `historyEntryTia${suffix}`
  )

  expect(await readEveryPage(viewerId, 1)).toEqual([
    sortsAfterSlugId,
    'WhatsNew:historyEntryTie',
    sortsBeforeSlugId
  ])
})

test('an entry with a 100-character slug pages past', async () => {
  registerEntries(longSlug)
  const viewerId = await insertViewer()
  const deliveredAt = deliveredAtBySlug[longSlug]!
  const newerId = await insertNotification(viewerId, new Date(deliveredAt.getTime() + ms('1m')))
  const olderId = await insertNotification(viewerId, new Date(deliveredAt.getTime() - ms('1m')))

  const firstPage = await readHistory(viewerId, {first: 2})
  const {endCursor} = firstPage.connection.pageInfo

  expect(longSlug).toHaveLength(100)
  expect(firstPage.ids).toEqual([newerId, `WhatsNew:${longSlug}`])
  expect(decodeKeysetCursor(endCursor!)).toMatchObject({id: longSlug})
  expect((await readHistory(viewerId, {first: 2, after: endCursor})).ids).toEqual([olderId])
})

test('a scoped History has no entries', async () => {
  registerEntries('historyEntryJoin')
  const viewerId = await insertViewer()

  expect((await readHistory(viewerId, {first: 10})).ids).toEqual(['WhatsNew:historyEntryJoin'])
  for (const scope of [{teamIds: ['historyEntryTeam']}, {orgIds: ['historyEntryOrg']}]) {
    expect((await readHistory(viewerId, {first: 10, scope})).ids).toEqual([])
  }
})

test('with no entries History is unchanged', async () => {
  registerEntries()
  const viewerId = await insertViewer()
  const newerId = await insertNotification(viewerId, minutesAgo(30))
  const olderId = await insertNotification(viewerId, minutesAgo(90))

  const {connection, ids} = await readHistory(viewerId, {first: 1})

  expect(ids).toEqual([newerId])
  expect(connection.pageInfo.hasNextPage).toBe(true)
  expect(await readEveryPage(viewerId, 10)).toEqual([newerId, olderId])
})
