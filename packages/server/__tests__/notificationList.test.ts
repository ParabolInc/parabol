import ms from 'ms'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {encodeNotificationListCursor} from '../postgres/queries/notificationListCursor'
import {sendPublic, signUp} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {
  type Auth,
  impersonationTokenFor,
  insertNotifications,
  LIMITED_TOKEN_ERROR,
  removeMember,
  send,
  setUpInterleavedHiddenRows,
  setUpMention,
  startTeamPrompt,
  tokenFor
} from './notificationFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

const NOTIFICATION_LIST = `
  query NotificationList($first: Int!, $after: String, $readAfter: DateTime) {
    viewer {
      notificationList(first: $first, after: $after, readAfter: $readAfter) {
        edges {
          cursor
          node {
            id
            type
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  }
`

const NOTIFICATION_LIST_WITH_RESPONSE = `
  query NotificationListWithResponse($first: Int!, $after: String, $readAfter: DateTime) {
    viewer {
      notificationList(first: $first, after: $after, readAfter: $readAfter) {
        edges {
          cursor
          node {
            id
            type
            ... on NotifyResponseReplied {
              response {
                id
              }
            }
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  }
`

const BELL_SHAPED_PAGE = `
  query BellShapedNotificationPage($after: DateTime, $first: Int!) {
    viewer {
      notifications(first: $first, after: $after) {
        edges {
          cursor
          node {
            id
          }
        }
        pageInfo {
          endCursor
          hasNextPage
        }
      }
    }
  }
`

type NotificationListPage = {
  edges: {cursor: string; node: {id: string; type: string} | null}[]
  pageInfo: {hasNextPage: boolean; endCursor: string | null}
}
type NotificationListData = {viewer: {notificationList: NotificationListPage}}

const idsOf = (data: NotificationListData) =>
  data.viewer.notificationList.edges.map(({node}) => node!.id)

const typesOf = (data: NotificationListData) =>
  data.viewer.notificationList.edges.map(({node}) => node!.type)

const walk = async (
  query: string,
  auth: Auth,
  variables: Record<string, unknown>,
  pageSize: number
) => {
  const ids: string[] = []
  let after: string | null = null
  for (let pageCount = 0; pageCount < 20; pageCount++) {
    const data: NotificationListData = await send(
      query,
      {...variables, first: pageSize, after},
      auth
    )
    ids.push(...idsOf(data))
    const {hasNextPage, endCursor} = data.viewer.notificationList.pageInfo
    if (!hasNextPage) return ids
    after = endCursor
  }
  throw new Error('walk did not reach the last page in 20 pages')
}

const archivedRow = (viewer: {teamId: string; userId: string}) =>
  ({type: 'TEAM_ARCHIVED', teamId: viewer.teamId, archivorUserId: viewer.userId}) as const

test('a burst that shares one timestamp pages by id, with nothing skipped or repeated', async () => {
  const viewer = await signUp()
  const auth = {cookie: viewer.cookie}
  const kickedOutRow = {
    type: 'KICKED_OUT',
    teamId: viewer.teamId,
    evictorUserId: viewer.userId,
    createdAt: new Date(Date.now() - ms('1m'))
  } as const
  const [teamArchivedId, ...kickedOutIds] = await insertNotifications(viewer.userId, [
    {...archivedRow(viewer), createdAt: new Date()},
    kickedOutRow,
    kickedOutRow,
    kickedOutRow,
    kickedOutRow,
    kickedOutRow
  ])

  const idsInOnePage = idsOf(await send(NOTIFICATION_LIST, {first: 500}, auth))

  expect(idsInOnePage).toEqual([teamArchivedId, ...[...kickedOutIds].sort().reverse()])
  expect(await walk(NOTIFICATION_LIST, auth, {}, 2)).toEqual(idsInOnePage)
  expect(await walk(NOTIFICATION_LIST, auth, {}, 1)).toEqual(idsInOnePage)
})

test('rows inside one millisecond page one at a time without a skip', async () => {
  const viewer = await signUp()
  const auth = {cookie: viewer.cookie}
  const insertedIds = await insertNotifications(viewer.userId, [
    {...archivedRow(viewer), createdAt: '2026-11-29T12:00:00.123456Z'},
    {...archivedRow(viewer), createdAt: '2026-11-29T12:00:00.123400Z'},
    {...archivedRow(viewer), createdAt: '2026-11-29T12:00:00.123000Z'}
  ])

  expect(await walk(NOTIFICATION_LIST, auth, {}, 1)).toEqual(insertedIds)
  expect(await walk(NOTIFICATION_LIST, auth, {}, 2)).toEqual(insertedIds)
  const firstPage: NotificationListPage = (await send(NOTIFICATION_LIST, {first: 1}, auth)).viewer
    .notificationList
  expect(firstPage.pageInfo.endCursor).toBe(
    encodeNotificationListCursor('2026-11-29T12:00:00.123456Z', insertedIds[0]!)
  )
})

test('ids that share a timestamp sort in byte order, as JavaScript sorts them', async () => {
  const viewer = await signUp()
  const auth = {cookie: viewer.cookie}
  const prefix = generateUID()
  const sharedCreatedAt = new Date(Date.now() - ms('1m'))
  const insertedIds = await insertNotifications(
    viewer.userId,
    ['A', 'a', 'B', 'b', 'Z'].map((letter) => ({
      ...archivedRow(viewer),
      id: `${prefix}${letter}`,
      createdAt: sharedCreatedAt
    }))
  )
  const idsInByteOrderNewestFirst = [...insertedIds].sort().reverse()

  expect(idsOf(await send(NOTIFICATION_LIST, {first: 500}, auth))).toEqual(
    idsInByteOrderNewestFirst
  )
  expect(await walk(NOTIFICATION_LIST, auth, {}, 2)).toEqual(idsInByteOrderNewestFirst)
})

test("readAfter keeps every unread notification and only recent read ones, and only the viewer's", async () => {
  const viewer = await signUp()
  const other = await signUp()
  const auth = {cookie: viewer.cookie}
  const daysAgo = (days: number) => new Date(Date.now() - ms(`${days}d`))
  const [recentUnread, recentClicked, recentRead, oldUnread, oldClicked, oldRead] =
    await insertNotifications(viewer.userId, [
      {...archivedRow(viewer), status: 'UNREAD', createdAt: daysAgo(1)},
      {...archivedRow(viewer), status: 'CLICKED', createdAt: daysAgo(2)},
      {...archivedRow(viewer), status: 'READ', createdAt: daysAgo(3)},
      {...archivedRow(viewer), status: 'UNREAD', createdAt: daysAgo(40)},
      {...archivedRow(viewer), status: 'CLICKED', createdAt: daysAgo(41)},
      {...archivedRow(viewer), status: 'READ', createdAt: daysAgo(42)}
    ])
  await insertNotifications(other.userId, [
    {...archivedRow(viewer), status: 'READ', createdAt: daysAgo(1)}
  ])

  const inbox = await send(
    NOTIFICATION_LIST,
    {first: 500, readAfter: daysAgo(30).toISOString()},
    auth
  )
  const everything = await send(NOTIFICATION_LIST, {first: 500}, auth)

  expect(idsOf(inbox)).toEqual([recentUnread, recentClicked, recentRead, oldUnread])
  expect(idsOf(everything)).toEqual([
    recentUnread,
    recentClicked,
    recentRead,
    oldUnread,
    oldClicked,
    oldRead
  ])
})

test("a guessed cursor only narrows the list, and never brings back someone else's row", async () => {
  const viewer = await signUp()
  const other = await signUp()
  const auth = {cookie: viewer.cookie}
  const [newerRow, olderRow] = await insertNotifications(viewer.userId, [
    {...archivedRow(viewer), createdAt: '2026-11-29T12:00:00.500000Z'},
    {...archivedRow(viewer), createdAt: '2026-11-29T12:00:00.100000Z'}
  ])
  const [othersMiddleRow] = await insertNotifications(other.userId, [
    {...archivedRow(viewer), createdAt: '2026-11-29T12:00:00.300000Z'}
  ])
  const listAfter = (createdAt: string, id: string) =>
    send(NOTIFICATION_LIST, {first: 500, after: encodeNotificationListCursor(createdAt, id)}, auth)

  const afterOthersRow = await listAfter('2026-11-29T12:00:00.300000Z', othersMiddleRow!)
  const afterFarFuture = await listAfter('2999-01-01T00:00:00.000000Z', 'zzzz')
  const afterFarPast = await listAfter('2000-01-01T00:00:00.000000Z', 'a')

  expect(idsOf(afterOthersRow)).toEqual([olderRow])
  expect(idsOf(afterFarFuture)).toEqual([newerRow, olderRow])
  expect(afterFarPast.viewer.notificationList).toEqual({
    edges: [],
    pageInfo: {hasNextPage: false, endCursor: null}
  })
})

test("a removed member's list leaves out the old mention, with or without the window", async () => {
  const {owner, member} = await setUpMention()
  const memberAuth = {bearerToken: await tokenFor(member.userId)}
  expect(typesOf(await send(NOTIFICATION_LIST, {first: 500}, memberAuth))).toContain(
    'DISCUSSION_MENTIONED'
  )

  await removeMember(owner, member)

  const formerMemberAuth = {bearerToken: await tokenFor(member.userId)}
  expect(typesOf(await send(NOTIFICATION_LIST, {first: 500}, formerMemberAuth))).toEqual([
    'KICKED_OUT'
  ])
  const inboxWindow = {first: 500, readAfter: new Date(Date.now() - ms('30d')).toISOString()}
  expect(typesOf(await send(NOTIFICATION_LIST, inboxWindow, formerMemberAuth))).toEqual([
    'KICKED_OUT'
  ])
})

test("hidden rows don't shorten a page", async () => {
  const {viewer, rowIds} = await setUpInterleavedHiddenRows()
  const auth = {cookie: viewer.cookie}

  const firstPage = await send(NOTIFICATION_LIST, {first: 2}, auth)

  expect(idsOf(firstPage)).toEqual([rowIds[0], rowIds[2]])
  expect(firstPage.viewer.notificationList.pageInfo.hasNextPage).toBe(true)
  expect(await walk(NOTIFICATION_LIST, auth, {}, 2)).toEqual([rowIds[0], rowIds[2], rowIds[4]])
})

test('one broken notification leaves the rest of the list', async () => {
  const viewer = await signUp()
  const meetingId = await startTeamPrompt(viewer)
  const [, teamArchivedId] = await insertNotifications(viewer.userId, [
    {type: 'RESPONSE_REPLIED', meetingId, authorId: viewer.userId, createdAt: new Date()},
    {...archivedRow(viewer), createdAt: new Date(Date.now() - ms('1m'))}
  ])

  const res = await sendPublic({
    query: NOTIFICATION_LIST_WITH_RESPONSE,
    variables: {first: 500},
    cookie: viewer.cookie
  })

  const page: NotificationListPage = res.data.viewer.notificationList
  expect(page.edges.map(({node}) => node?.id ?? null)).toEqual([null, teamArchivedId])
  expect(typeof page.edges[0]!.cursor).toBe('string')
  expect(page.pageInfo.hasNextPage).toBe(false)
  expect(page.pageInfo.endCursor).toBe(page.edges[1]!.cursor)
  expect(res.errors).toHaveLength(1)
})

test.each([0, 501])('first: %i is refused', async (first) => {
  const viewer = await signUp()

  const res = await sendPublic({
    query: NOTIFICATION_LIST,
    variables: {first},
    cookie: viewer.cookie
  })

  expect(res.errors?.[0]).toMatchObject({
    message: 'first must be between 1 and 500',
    extensions: {code: 'BAD_USER_INPUT'}
  })
})

test.each([
  ['text', 'not a cursor'],
  ['empty', ''],
  ["the bell's date cursor", new Date().toJSON()],
  ['a date that does not exist', encodeNotificationListCursor('2026-02-30T00:00:00.000000Z', 'a')]
])('an after that is %s is refused', async (_label, after) => {
  const viewer = await signUp()

  const res = await sendPublic({
    query: NOTIFICATION_LIST,
    variables: {first: 10, after},
    cookie: viewer.cookie
  })

  expect(res.errors?.[0]).toMatchObject({
    message: 'after must be an endCursor from notificationList',
    extensions: {code: 'BAD_USER_INPUT'}
  })
})

test("the bell's query shape still pages by date", async () => {
  const viewer = await signUp()
  const auth = {cookie: viewer.cookie}
  const rowIds = await insertNotifications(viewer.userId, [
    {...archivedRow(viewer), createdAt: new Date(Date.now() - ms('1m'))},
    {...archivedRow(viewer), createdAt: new Date(Date.now() - ms('2m'))},
    {...archivedRow(viewer), createdAt: new Date(Date.now() - ms('3m'))}
  ])

  const firstPage = (await send(BELL_SHAPED_PAGE, {first: 2}, auth)).viewer.notifications
  expect(firstPage.edges.map(({node}: {node: {id: string}}) => node.id)).toEqual([
    rowIds[0],
    rowIds[1]
  ])
  for (const {cursor} of firstPage.edges) expect(cursor).toBe(new Date(cursor).toJSON())
  expect(firstPage.pageInfo.hasNextPage).toBe(true)

  const secondPage = (
    await send(BELL_SHAPED_PAGE, {first: 2, after: firstPage.pageInfo.endCursor}, auth)
  ).viewer.notifications
  expect(secondPage.edges.map(({node}: {node: {id: string}}) => node.id)).toEqual([rowIds[2]])
  expect(secondPage.pageInfo.hasNextPage).toBe(false)
})

test("an impersonation token lists the person's notifications", async () => {
  const {member} = await setUpMention()

  const impersonatedList = await send(
    NOTIFICATION_LIST,
    {first: 500},
    {bearerToken: await impersonationTokenFor(member.userId)}
  )
  const ownList = await send(
    NOTIFICATION_LIST,
    {first: 500},
    {bearerToken: await tokenFor(member.userId)}
  )

  expect(idsOf(impersonatedList)).toEqual(idsOf(ownList))
  expect(typesOf(impersonatedList)).toContain('DISCUSSION_MENTIONED')
})

test('a token limited to a team cannot list notifications', async () => {
  const {member} = await setUpMention()
  const limitedToken = await createPersonalAccessToken(['USERS_READ'], {
    cookie: member.cookie,
    grantedTeamIds: [member.teamId],
    grantedOrgIds: []
  })

  const res = await sendPublic({
    query: NOTIFICATION_LIST,
    variables: {first: 500},
    bearerToken: limitedToken
  })

  expect(res.errors?.[0]).toMatchObject(LIMITED_TOKEN_ERROR)
})
