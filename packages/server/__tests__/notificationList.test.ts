import ms from 'ms'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {encodeKeysetCursor} from '../postgres/queries/keysetCursor'
import {sendPublic, signUp} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {
  impersonationTokenFor,
  insertNotifications,
  LIMITED_TOKEN_ERROR,
  removeMember,
  SECRET_TEXT,
  send,
  setUpInterleavedHiddenRows,
  setUpMention,
  startTeamPrompt,
  type TestUser,
  tokenFor
} from './notificationFixtures'
import {setUpScopedRows, walk} from './scopedNotificationRows'

afterAll(async () => {
  await getKysely().destroy()
})

const notificationListQuery = (extraNodeSelections = '') => `
  query NotificationList(
    $first: PositiveInt!
    $after: String
    $readAfter: DateTime
    $scope: NotificationScopeInput
  ) {
    viewer {
      notificationList(
        first: $first
        after: $after
        readAfter: $readAfter
        scope: $scope
      ) {
        edges {
          cursor
          node {
            id
            type
            ${extraNodeSelections}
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

const NOTIFICATION_LIST = notificationListQuery()

const SCOPED_NOTIFICATION_LIST = notificationListQuery(`
  ... on NotifyDiscussionMentioned {
    comment {
      plaintextContent
    }
  }
`)

const NOTIFICATION_LIST_WITH_RESPONSE = notificationListQuery(`
  ... on NotifyResponseReplied {
    response {
      id
    }
  }
`)

const BELL_SHAPED_PAGE = `
  query BellShapedNotificationPage($after: DateTime, $first: PositiveInt!) {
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
  expect(await walk(NOTIFICATION_LIST, 'notificationList', auth, {}, 2)).toEqual(idsInOnePage)
  expect(await walk(NOTIFICATION_LIST, 'notificationList', auth, {}, 1)).toEqual(idsInOnePage)
})

test('rows inside one millisecond page one at a time without a skip', async () => {
  const viewer = await signUp()
  const auth = {cookie: viewer.cookie}
  const insertedIds = await insertNotifications(viewer.userId, [
    {...archivedRow(viewer), createdAt: '2026-11-29T12:00:00.123456Z'},
    {...archivedRow(viewer), createdAt: '2026-11-29T12:00:00.123400Z'},
    {...archivedRow(viewer), createdAt: '2026-11-29T12:00:00.123000Z'}
  ])

  expect(await walk(NOTIFICATION_LIST, 'notificationList', auth, {}, 1)).toEqual(insertedIds)
  expect(await walk(NOTIFICATION_LIST, 'notificationList', auth, {}, 2)).toEqual(insertedIds)
  const firstPage: NotificationListPage = (await send(NOTIFICATION_LIST, {first: 1}, auth)).viewer
    .notificationList
  expect(firstPage.pageInfo.endCursor).toBe(
    encodeKeysetCursor('2026-11-29T12:00:00.123456Z', insertedIds[0]!)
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
  expect(await walk(NOTIFICATION_LIST, 'notificationList', auth, {}, 2)).toEqual(
    idsInByteOrderNewestFirst
  )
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

  const inboxResponse = await send(
    NOTIFICATION_LIST,
    {first: 500, readAfter: daysAgo(30).toISOString()},
    auth
  )
  const fullListResponse = await send(NOTIFICATION_LIST, {first: 500}, auth)

  expect(idsOf(inboxResponse)).toEqual([recentUnread, recentClicked, recentRead, oldUnread])
  expect(idsOf(fullListResponse)).toEqual([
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
    send(NOTIFICATION_LIST, {first: 500, after: encodeKeysetCursor(createdAt, id)}, auth)

  const afterOthersRowResponse = await listAfter('2026-11-29T12:00:00.300000Z', othersMiddleRow!)
  const afterFarFutureResponse = await listAfter('2999-01-01T00:00:00.000000Z', 'zzzz')
  const afterFarPastResponse = await listAfter('2000-01-01T00:00:00.000000Z', 'a')

  expect(idsOf(afterOthersRowResponse)).toEqual([olderRow])
  expect(idsOf(afterFarFutureResponse)).toEqual([newerRow, olderRow])
  expect(afterFarPastResponse.viewer.notificationList).toEqual({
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
  const inboxWindow = {first: 500, readAfter: new Date(Date.now() - ms('30d')).toISOString()}
  const [fullListResponse, inboxWindowResponse] = await Promise.all([
    send(NOTIFICATION_LIST, {first: 500}, formerMemberAuth),
    send(NOTIFICATION_LIST, inboxWindow, formerMemberAuth)
  ])
  expect(typesOf(fullListResponse)).toEqual(['KICKED_OUT'])
  expect(typesOf(inboxWindowResponse)).toEqual(['KICKED_OUT'])
})

test("hidden rows don't shorten a page", async () => {
  const {viewer, rowIds} = await setUpInterleavedHiddenRows()
  const auth = {cookie: viewer.cookie}

  const firstPage = await send(NOTIFICATION_LIST, {first: 2}, auth)

  expect(idsOf(firstPage)).toEqual([rowIds[0], rowIds[2]])
  expect(firstPage.viewer.notificationList.pageInfo.hasNextPage).toBe(true)
  expect(await walk(NOTIFICATION_LIST, 'notificationList', auth, {}, 2)).toEqual([
    rowIds[0],
    rowIds[2],
    rowIds[4]
  ])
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

test.each([
  [0, expect.stringContaining('PositiveInt must be a whole number from 1')],
  [501, 'first must be between 1 and 500']
])('first: %i is refused', async (first, message) => {
  const viewer = await signUp()

  const res = await sendPublic({
    query: NOTIFICATION_LIST,
    variables: {first},
    cookie: viewer.cookie
  })

  expect(res.errors?.[0]).toMatchObject({
    message,
    extensions: {code: 'BAD_USER_INPUT'}
  })
})

test('scope.supportThreads is refused, since it applies to History only', async () => {
  const viewer = await signUp()

  const res = await sendPublic({
    query: NOTIFICATION_LIST,
    variables: {first: 10, scope: {supportThreads: true}},
    cookie: viewer.cookie
  })

  expect(res.errors?.[0]).toMatchObject({
    message: 'scope.supportThreads applies to history only',
    extensions: {code: 'BAD_USER_INPUT'}
  })
  expect(res.data).toBeNull()
})

test.each([
  ['text', 'not a cursor'],
  ['empty', ''],
  ["the bell's date cursor", new Date().toJSON()],
  ['a date that does not exist', encodeKeysetCursor('2026-02-30T00:00:00.000000Z', 'a')]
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

const scopedIds = async (user: TestUser, variables: Record<string, unknown>) =>
  idsOf(
    await send(SCOPED_NOTIFICATION_LIST, {first: 500, ...variables}, {cookie: user.cookie})
  ).sort()

test("scope.teamIds keeps the team's rows and its meetings' rows, and nobody else's", async () => {
  const {viewer, other, rows} = await setUpScopedRows()
  const {meetingRow, teamRow, oldReadTeamRow, otherTeamRow} = rows

  expect(await scopedIds(viewer, {scope: {teamIds: [viewer.teamId]}})).toEqual(
    [meetingRow, teamRow, oldReadTeamRow].sort()
  )
  expect(await scopedIds(viewer, {scope: {teamIds: [other.teamId]}})).toEqual([otherTeamRow])
  expect(await scopedIds(viewer, {scope: {teamIds: [viewer.teamId, other.teamId]}})).toEqual(
    [meetingRow, teamRow, oldReadTeamRow, otherTeamRow].sort()
  )
})

test('scope.teamIds of a team the viewer left keeps the removal notice and drops the mention', async () => {
  const {owner, member} = await setUpMention()
  await insertNotifications(member.userId, [
    {type: 'TEAM_ARCHIVED', teamId: member.teamId, archivorUserId: member.userId}
  ])
  const listOwnerTeam = async () =>
    send(
      SCOPED_NOTIFICATION_LIST,
      {first: 500, scope: {teamIds: [owner.teamId]}},
      {bearerToken: await tokenFor(member.userId)}
    )
  const listBeforeRemoval = await listOwnerTeam()
  expect(typesOf(listBeforeRemoval)).toContain('DISCUSSION_MENTIONED')
  expect(JSON.stringify(listBeforeRemoval)).toContain(SECRET_TEXT)

  await removeMember(owner, member)

  const listAfterRemoval = await listOwnerTeam()
  expect(typesOf(listAfterRemoval)).toEqual(['KICKED_OUT'])
  expect(JSON.stringify(listAfterRemoval)).not.toContain(SECRET_TEXT)
})

test("scope.orgIds keeps the organization's billing rows, join requests and prompts to join, and only that organization's", async () => {
  const {viewer, other, rows} = await setUpScopedRows()
  const {orgRow, joinRequestRow, promptRow} = rows

  expect(await scopedIds(viewer, {scope: {orgIds: [viewer.orgId]}})).toEqual(
    [orgRow, joinRequestRow, promptRow].sort()
  )
  expect(await scopedIds(viewer, {scope: {orgIds: [other.orgId]}})).toEqual([])
})

test("a prompt to join shows under the organization it names, not another one, and only the viewer's", async () => {
  const {viewer, other} = await setUpScopedRows()
  const promptOnlyDomain = `n3-prompt-${generateUID()}.test`.toLowerCase()
  await getKysely()
    .updateTable('Organization')
    .set({activeDomain: promptOnlyDomain})
    .where('id', '=', other.orgId)
    .execute()
  const [promptForOtherOrg] = await insertNotifications(viewer.userId, [
    {type: 'PROMPT_TO_JOIN_ORG', activeDomain: promptOnlyDomain}
  ])
  const [othersPrompt] = await insertNotifications(other.userId, [
    {type: 'PROMPT_TO_JOIN_ORG', activeDomain: promptOnlyDomain}
  ])

  expect(await scopedIds(viewer, {scope: {orgIds: [other.orgId]}})).toEqual([promptForOtherOrg])
  expect(await scopedIds(viewer, {scope: {orgIds: [viewer.orgId]}})).not.toContain(
    promptForOtherOrg
  )
  expect(await scopedIds(other, {scope: {orgIds: [other.orgId]}})).toEqual([othersPrompt])
})

test('scope.pageIds keeps rows about that Page, and an id that is no Page matches nothing', async () => {
  const {viewer, pageId, rows} = await setUpScopedRows()

  expect(await scopedIds(viewer, {scope: {pageIds: [pageId]}})).toEqual([rows.pageRow])
  expect(await scopedIds(viewer, {scope: {pageIds: ['page:notAPage']}})).toEqual([])
})

test.each(['teamIds', 'orgIds', 'pageIds'])(
  'an empty %s matches nothing, even for a viewer with rows',
  async (listName) => {
    const {viewer} = await setUpScopedRows()
    expect(await scopedIds(viewer, {})).toHaveLength(8)

    const emptyListResponse = await send(
      SCOPED_NOTIFICATION_LIST,
      {first: 500, scope: {[listName]: []}},
      {cookie: viewer.cookie}
    )

    expect(emptyListResponse.viewer.notificationList).toEqual({
      edges: [],
      pageInfo: {hasNextPage: false, endCursor: null}
    })
  }
)

test.each([
  ['two non-empty lists', {teamIds: ['teamOne'], orgIds: ['orgOne']}],
  ['an empty list beside another', {teamIds: [], orgIds: ['orgOne']}]
])('%s are refused', async (_label, scope) => {
  const viewer = await signUp()

  const res = await sendPublic({
    query: SCOPED_NOTIFICATION_LIST,
    variables: {first: 10, scope},
    cookie: viewer.cookie
  })

  expect(res.errors?.[0]?.message).toMatch(
    'Exactly one key must be specified for OneOf type "NotificationScopeInput"'
  )
  expect(res.data ?? null).toBeNull()
})

test.each(['teamIds', 'orgIds', 'pageIds'])(
  'more than 100 %s are refused and exactly 100 are accepted',
  async (listName) => {
    const viewer = await signUp()
    const idsOfLength = (length: number) => Array.from({length}, () => generateUID())

    const tooManyIdsResponse = await sendPublic({
      query: SCOPED_NOTIFICATION_LIST,
      variables: {first: 10, scope: {[listName]: idsOfLength(101)}},
      cookie: viewer.cookie
    })
    const atCapResponse = await send(
      SCOPED_NOTIFICATION_LIST,
      {first: 10, scope: {[listName]: idsOfLength(100)}},
      {cookie: viewer.cookie}
    )

    expect(tooManyIdsResponse.errors?.[0]).toMatchObject({
      message: `scope.${listName} takes at most 100 ids`,
      extensions: {code: 'BAD_USER_INPUT'}
    })
    expect(tooManyIdsResponse.data).toBeNull()
    expect(atCapResponse.viewer.notificationList.edges).toEqual([])
  }
)

test.each(['teamIds', 'orgIds', 'pageIds'])(
  'an id in %s with a NUL character is refused as bad input, not a server error',
  async (listName) => {
    const viewer = await signUp()

    const nulIdResponse = await sendPublic({
      query: SCOPED_NOTIFICATION_LIST,
      variables: {first: 10, scope: {[listName]: [generateUID(), 'no\u0000Such']}},
      cookie: viewer.cookie
    })

    expect(nulIdResponse.errors).toHaveLength(1)
    expect(nulIdResponse.errors[0]).toMatchObject({
      message: `An id in scope.${listName} contains an invalid character`,
      extensions: {code: 'BAD_USER_INPUT'}
    })
    expect(nulIdResponse.data).toBeNull()
  }
)

test('a filter keeps the Inbox window and the cursor', async () => {
  const {viewer, rows} = await setUpScopedRows()
  const thirtyDaysAgo = new Date(Date.now() - ms('30d')).toISOString()

  expect(
    await walk(
      SCOPED_NOTIFICATION_LIST,
      'notificationList',
      {cookie: viewer.cookie},
      {scope: {teamIds: [viewer.teamId]}, readAfter: thirtyDaysAgo},
      1
    )
  ).toEqual([rows.meetingRow, rows.teamRow])
})
