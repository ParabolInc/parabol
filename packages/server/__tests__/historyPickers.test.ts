import ms from 'ms'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {CipherId} from '../utils/CipherId'
import {acceptTeamInvitation, createPage, sendPublic, signUp} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {
  ADD_TEAM,
  ARCHIVE_TEAM,
  insertNotifications,
  joinNewTeam,
  notificationIdOf,
  removeMember,
  send,
  startTeamPrompt,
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

const addTeam = async (owner: TestUser, name: string, invitees: string[] = [], isPublic = false) =>
  (
    await send(
      ADD_TEAM,
      {newTeam: {name, orgId: owner.orgId, isPublic}, invitees},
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

const HISTORY_TEAM_DETAILS = `
  query HistoryTeamDetails {
    viewer {
      historyTeams {
        id
        name
        lastMetAt
        scales {
          id
        }
      }
    }
  }
`

const historyTeamFieldQuery = (fieldName: string) => `
  query HistoryTeamField {
    viewer {
      historyTeams {
        id
        ${fieldName}
      }
    }
  }
`

type HistoryTeamDetails = {
  id: string
  name: string
  lastMetAt: string | null
  scales: {id: string}[]
}

const teamDetailsOf = async (user: TestUser, teamId: string): Promise<HistoryTeamDetails> =>
  (await send(HISTORY_TEAM_DETAILS, {}, {cookie: user.cookie})).viewer.historyTeams.find(
    ({id}: HistoryTeamDetails) => id === teamId
  )

const teamFieldOf = async (user: TestUser, teamId: string, fieldName: string) => {
  const res = await sendPublic({query: historyTeamFieldQuery(fieldName), cookie: user.cookie})
  const teams: Record<string, unknown>[] = res.data?.viewer?.historyTeams ?? []
  return {value: teams.find(({id}) => id === teamId)?.[fieldName], errors: res.errors ?? []}
}

test('a private team you left shows its name but not when it met or its scales, which its members read', async () => {
  const viewer = await signUp()
  const owner = await signUp()
  const {teamId, teammate} = await joinNewTeam(owner, viewer)
  await getKysely().updateTable('Team').set({isPublic: false}).where('id', '=', teamId).execute()
  await startTeamPrompt({...owner, teamId})
  await removeMember({...owner, teamId}, teammate)

  const memberDetails = await teamDetailsOf(owner, teamId)
  const formerMemberDetails = await teamDetailsOf(viewer, teamId)

  expect(memberDetails.lastMetAt).toEqual(expect.any(String))
  expect(memberDetails.scales.length).toBeGreaterThan(0)
  expect(formerMemberDetails).toEqual({
    id: teamId,
    name: memberDetails.name,
    lastMetAt: null,
    scales: []
  })
  for (const fieldName of ['autoJoin', 'createdAt', 'isPublic']) {
    expect(await teamFieldOf(viewer, teamId, fieldName)).toEqual({
      value: expect.anything(),
      errors: []
    })
  }
})

const KICKED_OUT_TEAM = `
  query KickedOutTeam($id: ID!) {
    viewer {
      notification(id: $id) {
        id
        ... on NotifyKickedOut {
          team {
            id
            name
            autoJoin
            createdAt
            isPublic
            lastMetAt
            scale(scaleId: "fibonacciScale") {
              id
            }
            scales {
              id
            }
          }
        }
      }
    }
  }
`

test('a notification about a private team you left still loads with the team', async () => {
  const viewer = await signUp()
  const owner = await signUp()
  const {teamId, teammate} = await joinNewTeam(owner, viewer)
  await getKysely().updateTable('Team').set({isPublic: false}).where('id', '=', teamId).execute()
  await startTeamPrompt({...owner, teamId})
  await removeMember({...owner, teamId}, teammate)
  const kickedOutId = await notificationIdOf(viewer.userId, 'KICKED_OUT')

  const res = await sendPublic({
    query: KICKED_OUT_TEAM,
    variables: {id: kickedOutId},
    cookie: viewer.cookie
  })

  expect(res.errors).toBeUndefined()
  expect(res.data.viewer.notification).toEqual({
    id: kickedOutId,
    team: {
      id: teamId,
      name: expect.any(String),
      autoJoin: expect.any(Boolean),
      createdAt: expect.any(String),
      isPublic: false,
      lastMetAt: null,
      scale: null,
      scales: []
    }
  })
})

test('a public team you left reads as it does for the rest of its organization', async () => {
  const viewer = await signUp()
  const owner = await signUp()
  const teamId = await addTeam(owner, `Team ${generateUID()}`, [viewer.email], true)
  const teammate = await acceptTeamInvitation(teamId, viewer)
  await startTeamPrompt({...owner, teamId})
  await removeMember({...owner, teamId}, teammate)

  const formerMemberDetails = await teamDetailsOf(viewer, teamId)
  expect(formerMemberDetails.lastMetAt).toEqual(expect.any(String))
  expect(formerMemberDetails.scales.length).toBeGreaterThan(0)
  for (const fieldName of ['autoJoin', 'createdAt', 'isPublic']) {
    expect(await teamFieldOf(viewer, teamId, fieldName)).toEqual({
      value: expect.anything(),
      errors: []
    })
  }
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

const HISTORY_PAGES = `
  query HistoryPages($first: PositiveInt!, $search: String) {
    viewer {
      historyPages(first: $first, search: $search) {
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
      history(first: 10, scope: {pageIds: [$pageId]}) {
        edges {
          node {
            id
          }
        }
      }
    }
  }
`

type HistoryPage = {id: string; title: string | null; access: {viewer: string | null}}

const pagesOf = async (
  user: TestUser,
  variables: Record<string, unknown>
): Promise<HistoryPage[]> =>
  (await send(HISTORY_PAGES, variables, {cookie: user.cookie})).viewer.historyPages

const pagesErrorOf = async (user: TestUser, variables: Record<string, unknown>) =>
  (await sendPublic({query: HISTORY_PAGES, variables, cookie: user.cookie})).errors?.[0]

const idsOf = (pages: HistoryPage[]) => pages.map(({id}) => id)

const titlesOf = (pages: HistoryPage[]) => pages.map(({title}) => title)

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

test.each([
  [0, expect.stringContaining('PositiveInt must be a whole number from 1')],
  [51, 'first must be between 1 and 50']
])('first %d is refused', async (first, message) => {
  const viewer = await signUp()

  expect(await pagesErrorOf(viewer, {first})).toMatchObject({
    message,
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

test.each([
  ['History teams', HISTORY_TEAMS, {}],
  ['History Pages', HISTORY_PAGES, {first: 5}]
])('a personal access token cannot list %s', async (_listName, query, variables) => {
  const viewer = await signUp()

  const res = await sendPublic({
    query,
    variables,
    bearerToken: await createPersonalAccessToken(['USERS_READ'], {cookie: viewer.cookie})
  })

  expect(res.errors?.[0]).toMatchObject({
    message: 'This kind of access token cannot do this',
    extensions: {code: 'FORBIDDEN'}
  })
})
