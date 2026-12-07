import ms from 'ms'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {CipherId} from '../utils/CipherId'
import {createPage, sendPublic, signUp} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {
  ADD_TEAM,
  ARCHIVE_TEAM,
  insertNotifications,
  joinNewTeam,
  removeMember,
  send,
  type TestUser
} from './notificationFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

const HISTORY_TEAMS = `
  query HistoryTeams {
    viewer {
      historyTeams {
        id
        name
        isArchived
        isViewerOnTeam
      }
    }
  }
`

type HistoryTeam = {id: string; name: string; isArchived: boolean; isViewerOnTeam: boolean}

const historyTeamsOf = async (user: TestUser): Promise<HistoryTeam[]> =>
  (await send(HISTORY_TEAMS, {}, {cookie: user.cookie})).viewer.historyTeams

const addTeam = async (owner: TestUser, name: string, invitees: string[] = []) =>
  (
    await send(
      ADD_TEAM,
      {newTeam: {name, orgId: owner.orgId, isPublic: false}, invitees},
      {cookie: owner.cookie}
    )
  ).addTeam.team.id as string

test('lists current, then archived, then left teams', async () => {
  const viewer = await signUp()
  const owner = await signUp()
  const {teamId: leftTeamId, teammate} = await joinNewTeam(owner, viewer)
  await removeMember({...owner, teamId: leftTeamId}, teammate)
  const archivedTeamId = await addTeam(viewer, `Team ${generateUID()}`)
  await send(ARCHIVE_TEAM, {teamId: archivedTeamId}, {cookie: viewer.cookie})

  const historyTeams = await historyTeamsOf(viewer)

  expect(historyTeams.map(({id}) => id)).toEqual([viewer.teamId, archivedTeamId, leftTeamId])
  expect(historyTeams.find(({id}) => id === leftTeamId)).toMatchObject({
    name: expect.any(String),
    isArchived: false,
    isViewerOnTeam: false
  })
  expect(historyTeams.find(({id}) => id === archivedTeamId)).toMatchObject({isArchived: true})
})

test('teams of one kind are ordered by name, ignoring case', async () => {
  const viewer = await signUp()
  const [bravoTeamId, alphaTeamId, charlieTeamId] = [
    await addTeam(viewer, 'Bravo'),
    await addTeam(viewer, 'alpha'),
    await addTeam(viewer, 'Charlie')
  ]

  const historyTeams = await historyTeamsOf(viewer)

  expect(historyTeams.map(({id}) => id).filter((id) => id !== viewer.teamId)).toEqual([
    alphaTeamId,
    bravoTeamId,
    charlieTeamId
  ])
})

test('a team you were only invited to is not listed', async () => {
  const viewer = await signUp()
  const owner = await signUp()
  const invitedTeamId = await addTeam(owner, `Team ${generateUID()}`, [viewer.email])
  const pendingInvitation = await getKysely()
    .selectFrom('TeamInvitation')
    .select('id')
    .where('teamId', '=', invitedTeamId)
    .where('email', '=', viewer.email)
    .executeTakeFirst()
  expect(pendingInvitation).toBeDefined()

  const historyTeams = await historyTeamsOf(viewer)

  expect(historyTeams.map(({id}) => id)).toEqual([viewer.teamId])
})

test('a personal access token cannot list History teams', async () => {
  const viewer = await signUp()

  const res = await sendPublic({
    query: HISTORY_TEAMS,
    bearerToken: await createPersonalAccessToken(['USERS_READ'], {cookie: viewer.cookie})
  })

  expect(res.errors?.[0]).toMatchObject({
    message: 'This kind of access token cannot do this',
    extensions: {code: 'FORBIDDEN'}
  })
})

const NOTIFICATION_PAGES = `
  query NotificationPages($first: Int!, $search: String) {
    viewer {
      notificationPages(first: $first, search: $search) {
        id
        title
        access {
          viewer
        }
      }
    }
  }
`

const HISTORY_OF_PAGE = `
  query HistoryOfPage($pageId: ID!) {
    viewer {
      history(first: 10, pageId: $pageId) {
        edges {
          node {
            id
          }
        }
      }
    }
  }
`

type NotificationPage = {id: string; title: string | null; access: {viewer: string | null}}

const pagesOf = async (
  user: TestUser,
  variables: Record<string, unknown>
): Promise<NotificationPage[]> =>
  (await send(NOTIFICATION_PAGES, variables, {cookie: user.cookie})).viewer.notificationPages

const pagesErrorOf = async (user: TestUser, variables: Record<string, unknown>) =>
  (await sendPublic({query: NOTIFICATION_PAGES, variables, cookie: user.cookie})).errors?.[0]

const idsOf = (pages: NotificationPage[]) => pages.map(({id}) => id)

const titlesOf = (pages: NotificationPage[]) => pages.map(({title}) => title)

const databaseIdOf = (pageId: string) => CipherId.fromClient(pageId)[0]

const updatePage = (
  pageId: string,
  fields: {title?: string; isSyncedBlock?: boolean; deletedAt?: Date}
) => getKysely().updateTable('Page').set(fields).where('id', '=', databaseIdOf(pageId)).execute()

const notifyAboutPage = (
  viewer: TestUser,
  owner: TestUser,
  pageId: string,
  notifiedAgo: number[] = [ms('1m')]
) =>
  insertNotifications(
    viewer.userId,
    notifiedAgo.map((milliseconds) => ({
      type: 'PAGE_ACCESS_GRANTED',
      pageId: databaseIdOf(pageId),
      ownerId: owner.userId,
      role: 'viewer',
      createdAt: new Date(Date.now() - milliseconds)
    }))
  )

const createTitledPage = async (viewer: TestUser, title: string) => {
  const pageId = await createPage(viewer.cookie)
  await updatePage(pageId, {title})
  await notifyAboutPage(viewer, viewer, pageId)
  return pageId
}

test('lists Pages with notifications for you, most recently notified first', async () => {
  const viewer = await signUp()
  const other = await signUp()
  const olderPageId = await createPage(viewer.cookie)
  const newerPageId = await createPage(viewer.cookie)
  const revisitedPageId = await createPage(viewer.cookie)
  const unnotifiedPageId = await createPage(viewer.cookie)
  await notifyAboutPage(viewer, viewer, olderPageId, [ms('2m'), ms('10m')])
  await notifyAboutPage(viewer, viewer, newerPageId, [ms('1m')])
  await notifyAboutPage(viewer, viewer, revisitedPageId, [ms('20m'), ms('30s')])
  await notifyAboutPage(other, viewer, unnotifiedPageId)

  expect(idsOf(await pagesOf(viewer, {first: 10}))).toEqual([
    revisitedPageId,
    newerPageId,
    olderPageId
  ])
})

test('a Page you cannot open stays, title only', async () => {
  const viewer = await signUp()
  const owner = await signUp()
  const pageId = await createPage(owner.cookie)
  await updatePage(pageId, {title: 'Roadmap'})
  await notifyAboutPage(viewer, owner, pageId)

  expect(await pagesOf(viewer, {first: 10})).toEqual([
    {id: pageId, title: 'Roadmap', access: {viewer: null}}
  ])
})

test('a Page deleted for good drops out with its notifications', async () => {
  const viewer = await signUp()
  const pageId = await createPage(viewer.cookie)
  const [notificationId] = await notifyAboutPage(viewer, viewer, pageId)
  const historyOfPage = async () =>
    (await send(HISTORY_OF_PAGE, {pageId}, {cookie: viewer.cookie})).viewer.history.edges.map(
      ({node}: {node: {id: string}}) => node.id
    )
  expect(idsOf(await pagesOf(viewer, {first: 10}))).toEqual([pageId])
  expect(await historyOfPage()).toEqual([notificationId])

  await getKysely().deleteFrom('Page').where('id', '=', databaseIdOf(pageId)).execute()

  expect(await pagesOf(viewer, {first: 10})).toEqual([])
  expect(await historyOfPage()).toEqual([])
})

test('search matches % and _ literally', async () => {
  const viewer = await signUp()
  for (const title of ['100% done', '100 done', 'a_b', 'ab']) {
    await createTitledPage(viewer, title)
  }

  expect(titlesOf(await pagesOf(viewer, {first: 10, search: '%'}))).toEqual(['100% done'])
  expect(titlesOf(await pagesOf(viewer, {first: 10, search: '_'}))).toEqual(['a_b'])
})

test('search ignores case and surrounding spaces, and a blank search lists every Page', async () => {
  const viewer = await signUp()
  const roadmapPageId = await createTitledPage(viewer, 'Roadmap')
  const budgetPageId = await createTitledPage(viewer, 'Budget')

  expect(idsOf(await pagesOf(viewer, {first: 10, search: '  ROADMAP '}))).toEqual([roadmapPageId])
  expect(idsOf(await pagesOf(viewer, {first: 10, search: '   '})).sort()).toEqual(
    [roadmapPageId, budgetPageId].sort()
  )
})

test('a NUL in the search is ignored', async () => {
  const viewer = await signUp()
  const roadmapPageId = await createTitledPage(viewer, 'Roadmap')

  expect(idsOf(await pagesOf(viewer, {first: 10, search: 'Road\u0000map'}))).toEqual([
    roadmapPageId
  ])
})

test("a synced block you can't open lists with no title and is never found by search", async () => {
  const viewer = await signUp()
  const owner = await signUp()
  const syncedBlockId = await createPage(owner.cookie)
  await updatePage(syncedBlockId, {title: 'Secret plan', isSyncedBlock: true})
  await notifyAboutPage(viewer, owner, syncedBlockId)

  expect(await pagesOf(viewer, {first: 10})).toContainEqual({
    id: syncedBlockId,
    title: null,
    access: {viewer: null}
  })
  expect(idsOf(await pagesOf(viewer, {first: 10, search: 'S'}))).not.toContain(syncedBlockId)
  expect(idsOf(await pagesOf(viewer, {first: 10, search: 'Secret plan'}))).not.toContain(
    syncedBlockId
  )
})

test('a Page in Trash stays listed', async () => {
  const viewer = await signUp()
  const pageId = await createPage(viewer.cookie)
  await notifyAboutPage(viewer, viewer, pageId)
  await updatePage(pageId, {deletedAt: new Date()})

  expect(idsOf(await pagesOf(viewer, {first: 10}))).toEqual([pageId])
})

test('first limits how many Pages come back', async () => {
  const viewer = await signUp()
  const pageIds = [
    await createTitledPage(viewer, 'One'),
    await createTitledPage(viewer, 'Two'),
    await createTitledPage(viewer, 'Three')
  ]

  expect(await pagesOf(viewer, {first: 2})).toHaveLength(2)
  expect(await pagesOf(viewer, {first: 50})).toHaveLength(pageIds.length)
})

test.each([[0], [51]])('first %d is refused', async (first) => {
  const viewer = await signUp()

  expect(await pagesErrorOf(viewer, {first})).toMatchObject({
    message: 'first must be between 1 and 50',
    extensions: {code: 'BAD_USER_INPUT'}
  })
})

test('a search over 200 characters is refused', async () => {
  const viewer = await signUp()

  expect(await pagesErrorOf(viewer, {first: 5, search: 'a'.repeat(200)})).toBeUndefined()
  expect(await pagesErrorOf(viewer, {first: 5, search: 'a'.repeat(201)})).toMatchObject({
    message: 'search takes at most 200 characters',
    extensions: {code: 'BAD_USER_INPUT'}
  })
})

test('a personal access token cannot list notification Pages', async () => {
  const viewer = await signUp()

  const res = await sendPublic({
    query: NOTIFICATION_PAGES,
    variables: {first: 5},
    bearerToken: await createPersonalAccessToken(['USERS_READ'], {cookie: viewer.cookie})
  })

  expect(res.errors?.[0]).toMatchObject({
    message: 'This kind of access token cannot do this',
    extensions: {code: 'FORBIDDEN'}
  })
})
