import ms from 'ms'
import getKysely from '../postgres/getKysely'
import {CipherId} from '../utils/CipherId'
import {createPage, sendPublic, signUp} from './common'
import {
  ARCHIVE_TEAM,
  type Auth,
  insertNotifications,
  notificationIdOf,
  removeMember,
  send,
  setUpMention,
  startTeamPrompt,
  type TestUser
} from './notificationFixtures'
import {insertTimelineEvents, setUpScopedRows, walk} from './scopedNotificationRows'

afterAll(async () => {
  await getKysely().destroy()
})

const HISTORY = `
  query HistoryScopes($first: Int!, $after: String, $orgId: ID, $teamId: ID, $pageId: ID) {
    viewer {
      history(first: $first, after: $after, orgId: $orgId, teamId: $teamId, pageId: $pageId) {
        edges {
          cursor
          node {
            __typename
            id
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

type HistoryData = {
  viewer: {
    history: {
      edges: {cursor: string; node: {__typename: string; id: string} | null}[]
      pageInfo: {hasNextPage: boolean; endCursor: string | null}
    }
  }
}

const historyOf = (
  user: TestUser,
  variables: Record<string, unknown> = {},
  auth: Auth = {cookie: user.cookie}
): Promise<HistoryData> => send(HISTORY, {first: 100, ...variables}, auth)

const idsAmong = (data: HistoryData, insertedIds: string[]) =>
  data.viewer.history.edges.flatMap(({node}) =>
    node && insertedIds.includes(node.id) ? [node.id] : []
  )

const errorOf = async (user: TestUser, variables: Record<string, unknown>) =>
  (await sendPublic({query: HISTORY, variables, cookie: user.cookie})).errors?.[0]

const ago = (milliseconds: number) => new Date(Date.now() - milliseconds)

const archivedRow = (user: TestUser) =>
  ({type: 'TEAM_ARCHIVED', teamId: user.teamId, archivorUserId: user.userId}) as const

const setUpHistoryRows = async () => {
  const scopedRows = await setUpScopedRows()
  const {viewer, meetingId, rows} = scopedRows
  const [pastMeetingId] = await insertTimelineEvents(viewer.userId, meetingId, [
    {createdAt: ago(ms('30s')), teamId: viewer.teamId, orgId: viewer.orgId}
  ])
  const notificationRowIds = Object.values(rows).map((rowId) => rowId!)
  return {
    ...scopedRows,
    pastMeetingId: pastMeetingId!,
    allIds: [pastMeetingId!, ...notificationRowIds]
  }
}

test('a team holds its past meetings and its notifications', async () => {
  const {viewer, rows, pastMeetingId, allIds} = await setUpHistoryRows()
  const {meetingRow, teamRow, oldReadTeamRow} = rows

  const teamHistory = await historyOf(viewer, {teamId: viewer.teamId})

  expect(idsAmong(teamHistory, allIds)).toEqual([
    pastMeetingId,
    meetingRow,
    teamRow,
    oldReadTeamRow
  ])
})

test('an organization holds its notifications and no meetings', async () => {
  const {viewer, rows, allIds} = await setUpHistoryRows()
  const {orgRow, joinRequestRow, promptRow} = rows

  const organizationHistory = await historyOf(viewer, {orgId: viewer.orgId})

  expect(idsAmong(organizationHistory, allIds)).toEqual([orgRow, joinRequestRow, promptRow])
})

test('a Page holds its notifications only', async () => {
  const {viewer, pageId, rows, allIds} = await setUpHistoryRows()

  const pageHistory = await historyOf(viewer, {pageId})

  expect(idsAmong(pageHistory, allIds)).toEqual([rows.pageRow])
})

test('a team you left keeps its removal notice and loses its meetings', async () => {
  const {owner, member, meetingId} = await setUpMention()
  const [pastMeetingId] = await insertTimelineEvents(member.userId, meetingId, [
    {createdAt: new Date(), teamId: owner.teamId, orgId: owner.orgId}
  ])
  const [ownTeamRowId] = await insertNotifications(member.userId, [
    {...archivedRow(member), createdAt: ago(ms('1h'))}
  ])
  const mentionId = await notificationIdOf(member.userId, 'DISCUSSION_MENTIONED')
  const beforeRemoval = await historyOf(member, {teamId: owner.teamId})
  expect(idsAmong(beforeRemoval, [pastMeetingId!, mentionId, ownTeamRowId!]).sort()).toEqual(
    [pastMeetingId!, mentionId].sort()
  )

  await removeMember(owner, member)

  const kickedOutId = await notificationIdOf(member.userId, 'KICKED_OUT')
  const touchedIds = [pastMeetingId!, mentionId, kickedOutId, ownTeamRowId!]
  expect(idsAmong(await historyOf(member), touchedIds)).toEqual([kickedOutId, ownTeamRowId])
  expect(idsAmong(await historyOf(member, {teamId: owner.teamId}), touchedIds)).toEqual([
    kickedOutId
  ])
})

test('an archived team keeps its past meetings; a mention from its meeting drops out', async () => {
  const viewer = await signUp()
  const meetingId = await startTeamPrompt(viewer)
  const [pastMeetingId] = await insertTimelineEvents(viewer.userId, meetingId, [
    {createdAt: ago(ms('3m')), teamId: viewer.teamId, orgId: viewer.orgId}
  ])
  const [meetingNoticeId, teamArchivedId, orgRowId] = await insertNotifications(viewer.userId, [
    {type: 'MEETING_STAGE_TIME_LIMIT_END', meetingId, createdAt: ago(ms('2m'))},
    {...archivedRow(viewer), createdAt: ago(ms('1m'))},
    {type: 'PROMOTE_TO_BILLING_LEADER', orgId: viewer.orgId, createdAt: ago(ms('4m'))}
  ])
  const insertedIds = [pastMeetingId!, meetingNoticeId!, teamArchivedId!, orgRowId!]
  expect(idsAmong(await historyOf(viewer), insertedIds)).toEqual([
    teamArchivedId,
    meetingNoticeId,
    pastMeetingId,
    orgRowId
  ])

  await send(ARCHIVE_TEAM, {teamId: viewer.teamId}, {cookie: viewer.cookie})

  expect(idsAmong(await historyOf(viewer), insertedIds)).toEqual([
    teamArchivedId,
    pastMeetingId,
    orgRowId
  ])
  expect(idsAmong(await historyOf(viewer, {teamId: viewer.teamId}), insertedIds)).toEqual([
    teamArchivedId,
    pastMeetingId
  ])
})

test("a team, org or Page that isn't yours shows none of its owner's rows", async () => {
  const viewer = await signUp()
  const other = await signUp()
  const meetingId = await startTeamPrompt(other)
  const otherPageId = await createPage(other.cookie, other.teamId)
  const [pastMeetingId] = await insertTimelineEvents(other.userId, meetingId, [
    {createdAt: ago(ms('3m')), teamId: other.teamId, orgId: other.orgId}
  ])
  const [teamArchivedId, orgRowId, pageRowId] = await insertNotifications(other.userId, [
    archivedRow(other),
    {type: 'PROMOTE_TO_BILLING_LEADER', orgId: other.orgId},
    {
      type: 'PAGE_ACCESS_GRANTED',
      pageId: CipherId.fromClient(otherPageId)[0],
      ownerId: other.userId,
      role: 'viewer'
    }
  ])
  const otherRowIds = [pastMeetingId!, teamArchivedId!, orgRowId!, pageRowId!]

  expect(idsAmong(await historyOf(other, {teamId: other.teamId}), otherRowIds).sort()).toEqual(
    [pastMeetingId!, teamArchivedId!].sort()
  )
  expect(idsAmong(await historyOf(other, {orgId: other.orgId}), otherRowIds)).toEqual([orgRowId])
  expect(idsAmong(await historyOf(other, {pageId: otherPageId}), otherRowIds)).toEqual([pageRowId])
  for (const scope of [
    {teamId: other.teamId},
    {orgId: other.orgId},
    {pageId: otherPageId},
    {pageId: 'page:999'}
  ]) {
    expect(idsAmong(await historyOf(viewer, scope), otherRowIds)).toEqual([])
  }
})

test('a scoped cursor pages without a skip', async () => {
  const {viewer} = await setUpHistoryRows()
  const teamHistory = await historyOf(viewer, {teamId: viewer.teamId})
  const idsInOnePage = teamHistory.viewer.history.edges.map(({node}) => node!.id)

  expect(idsInOnePage).toHaveLength(4)
  for (const pageSize of [1, 2, 3]) {
    expect(
      await walk(HISTORY, 'history', {cookie: viewer.cookie}, {teamId: viewer.teamId}, pageSize)
    ).toEqual(idsInOnePage)
  }
})

test.each([
  ['a team and an organization', {teamId: 'teamOne', orgId: 'orgOne'}],
  ['an organization and a Page', {orgId: 'orgOne', pageId: 'page:1'}],
  ['a team and a Page', {teamId: 'teamOne', pageId: 'page:1'}]
])('two scopes at once are refused: %s', async (_scopes, scope) => {
  const viewer = await signUp()

  expect(await errorOf(viewer, {first: 5, ...scope})).toMatchObject({
    message: 'Filter by orgId, teamId or pageId, not more than one',
    extensions: {code: 'BAD_USER_INPUT'}
  })
})

test.each(['teamId', 'orgId'])('a NUL in %s is refused as bad input', async (argName) => {
  const viewer = await signUp()

  expect(await errorOf(viewer, {first: 5, [argName]: 'no\u0000Such'})).toMatchObject({
    message: 'An id contains an invalid character',
    extensions: {code: 'BAD_USER_INPUT'}
  })
})
