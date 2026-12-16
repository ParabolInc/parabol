import ms from 'ms'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import SupportThreadId from '../support/SupportThreadId'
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
import {ago, insertTimelineEvents, setUpScopedRows, walk} from './scopedNotificationRows'
import {seedForNewCustomer} from './supportTestHelpers'

afterAll(async () => {
  await getKysely().destroy()
})

const HISTORY = `
  query HistoryScopes(
    $first: PositiveInt!
    $after: String
    $scope: NotificationScopeInput
    $meetingTypes: [MeetingTypeEnum!]
    $includeNotifications: Boolean
  ) {
    viewer {
      history(
        first: $first
        after: $after
        scope: $scope
        meetingTypes: $meetingTypes
        includeNotifications: $includeNotifications
      ) {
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

  const teamHistory = await historyOf(viewer, {scope: {teamIds: [viewer.teamId]}})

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

  const organizationHistory = await historyOf(viewer, {scope: {orgIds: [viewer.orgId]}})

  expect(idsAmong(organizationHistory, allIds)).toEqual([orgRow, joinRequestRow, promptRow])
})

test('a Page holds its notifications only', async () => {
  const {viewer, pageId, rows, allIds} = await setUpHistoryRows()

  const pageHistory = await historyOf(viewer, {scope: {pageIds: [pageId]}})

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
  const beforeRemoval = await historyOf(member, {scope: {teamIds: [owner.teamId]}})
  expect(idsAmong(beforeRemoval, [pastMeetingId!, mentionId, ownTeamRowId!]).sort()).toEqual(
    [pastMeetingId!, mentionId].sort()
  )

  await removeMember(owner, member)

  const kickedOutId = await notificationIdOf(member.userId, 'KICKED_OUT')
  const touchedIds = [pastMeetingId!, mentionId, kickedOutId, ownTeamRowId!]
  expect(idsAmong(await historyOf(member), touchedIds)).toEqual([kickedOutId, ownTeamRowId])
  expect(idsAmong(await historyOf(member, {scope: {teamIds: [owner.teamId]}}), touchedIds)).toEqual(
    [kickedOutId]
  )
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
  expect(
    idsAmong(await historyOf(viewer, {scope: {teamIds: [viewer.teamId]}}), insertedIds)
  ).toEqual([teamArchivedId, pastMeetingId])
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

  expect(
    idsAmong(await historyOf(other, {scope: {teamIds: [other.teamId]}}), otherRowIds).sort()
  ).toEqual([pastMeetingId!, teamArchivedId!].sort())
  expect(idsAmong(await historyOf(other, {scope: {orgIds: [other.orgId]}}), otherRowIds)).toEqual([
    orgRowId
  ])
  expect(idsAmong(await historyOf(other, {scope: {pageIds: [otherPageId]}}), otherRowIds)).toEqual([
    pageRowId
  ])
  for (const scope of [
    {teamIds: [other.teamId]},
    {orgIds: [other.orgId]},
    {pageIds: [otherPageId]},
    {pageIds: ['page:999']}
  ]) {
    expect(idsAmong(await historyOf(viewer, {scope}), otherRowIds)).toEqual([])
  }
})

test('a scoped cursor pages without a skip', async () => {
  const {viewer} = await setUpHistoryRows()
  const teamHistory = await historyOf(viewer, {scope: {teamIds: [viewer.teamId]}})
  const idsInOnePage = teamHistory.viewer.history.edges.map(({node}) => node!.id)

  expect(idsInOnePage).toHaveLength(4)
  for (const pageSize of [1, 2, 3]) {
    expect(
      await walk(
        HISTORY,
        'history',
        {cookie: viewer.cookie},
        {scope: {teamIds: [viewer.teamId]}},
        pageSize
      )
    ).toEqual(idsInOnePage)
  }
})

test.each([
  ['a team and an organization', {teamIds: ['teamOne'], orgIds: ['orgOne']}],
  ['an organization and a Page', {orgIds: ['orgOne'], pageIds: ['page:1']}],
  ['a team and a Page', {teamIds: ['teamOne'], pageIds: ['page:1']}]
])('two scopes at once are refused: %s', async (_scopes, scope) => {
  const viewer = await signUp()

  const res = await sendPublic({
    query: HISTORY,
    variables: {first: 5, scope},
    cookie: viewer.cookie
  })

  expect(res.errors?.[0]?.message).toMatch(
    'Exactly one key must be specified for OneOf type "NotificationScopeInput"'
  )
  expect(res.data ?? null).toBeNull()
})

test.each(['teamIds', 'orgIds', 'pageIds'])(
  'a NUL in scope.%s is refused as bad input',
  async (listName) => {
    const viewer = await signUp()

    expect(await errorOf(viewer, {first: 5, scope: {[listName]: ['no\u0000Such']}})).toMatchObject({
      message: `An id in scope.${listName} contains an invalid character`,
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
)

const ALL_MEETING_TYPES = ['retrospective', 'action', 'poker', 'teamPrompt', 'teamHealth']

test('a team shows only the meeting kinds asked for, and a notification about a meeting follows its kind', async () => {
  const {viewer, rows, pastMeetingId, allIds} = await setUpHistoryRows()
  const {meetingRow, teamRow, oldReadTeamRow} = rows
  const teamScope = {teamIds: [viewer.teamId]}

  const retroHistory = await historyOf(viewer, {scope: teamScope, meetingTypes: ['retrospective']})
  const standupHistory = await historyOf(viewer, {
    scope: teamScope,
    meetingTypes: ['teamPrompt'],
    includeNotifications: false
  })

  expect(idsAmong(retroHistory, allIds)).toEqual([teamRow, oldReadTeamRow])
  expect(idsAmong(standupHistory, allIds)).toEqual([pastMeetingId, meetingRow])
})

test('a team with no meeting kinds keeps the notifications that belong to no meeting', async () => {
  const {viewer, rows, allIds} = await setUpHistoryRows()

  const teamHistory = await historyOf(viewer, {scope: {teamIds: [viewer.teamId]}, meetingTypes: []})

  expect(idsAmong(teamHistory, allIds)).toEqual([rows.teamRow, rows.oldReadTeamRow])
})

test('an organization adds the meetings of its teams the viewer is on when asked', async () => {
  const {viewer, rows, pastMeetingId, allIds} = await setUpHistoryRows()
  const {orgRow, joinRequestRow, promptRow} = rows

  const organizationHistory = await historyOf(viewer, {
    scope: {orgIds: [viewer.orgId]},
    meetingTypes: ALL_MEETING_TYPES
  })

  expect(idsAmong(organizationHistory, allIds)).toEqual([
    pastMeetingId,
    orgRow,
    joinRequestRow,
    promptRow
  ])
})

test('an organization’s meetings leave out its teams the viewer isn’t on and other organizations’ teams', async () => {
  const {viewer, other, meetingId, pastMeetingId} = await setUpHistoryRows()
  const unjoinedTeamId = generateUID()
  const pg = getKysely()
  await pg
    .insertInto('Team')
    .values({id: unjoinedTeamId, name: `Team ${generateUID()}`, orgId: viewer.orgId})
    .execute()
  await pg
    .insertInto('TeamMember')
    .values({
      id: TeamMemberId.join(other.teamId, viewer.userId),
      teamId: other.teamId,
      userId: viewer.userId,
      isLead: false
    })
    .execute()
  const [unjoinedTeamMeetingId, otherOrgMeetingId] = await insertTimelineEvents(
    viewer.userId,
    meetingId,
    [
      {createdAt: ago(ms('10s')), teamId: unjoinedTeamId, orgId: viewer.orgId},
      {createdAt: ago(ms('20s')), teamId: other.teamId, orgId: other.orgId}
    ]
  )
  const meetingIds = [pastMeetingId, unjoinedTeamMeetingId!, otherOrgMeetingId!]

  const organizationHistory = await historyOf(viewer, {
    scope: {orgIds: [viewer.orgId]},
    meetingTypes: ALL_MEETING_TYPES
  })

  expect(idsAmong(organizationHistory, meetingIds)).toEqual([pastMeetingId])
  expect(idsAmong(await historyOf(viewer), meetingIds)).toEqual([otherOrgMeetingId, pastMeetingId])
})

test('an organization keeps the meetings of its archived teams', async () => {
  const {viewer, pastMeetingId, allIds} = await setUpHistoryRows()
  await getKysely()
    .updateTable('Team')
    .set({isArchived: true})
    .where('id', '=', viewer.teamId)
    .execute()

  const organizationHistory = await historyOf(viewer, {
    scope: {orgIds: [viewer.orgId]},
    meetingTypes: ALL_MEETING_TYPES,
    includeNotifications: false
  })

  expect(idsAmong(organizationHistory, allIds)).toEqual([pastMeetingId])
})

test('an organization without notifications shows only its meetings', async () => {
  const {viewer, pastMeetingId, allIds} = await setUpHistoryRows()

  const organizationHistory = await historyOf(viewer, {
    scope: {orgIds: [viewer.orgId]},
    meetingTypes: ALL_MEETING_TYPES,
    includeNotifications: false
  })

  expect(idsAmong(organizationHistory, allIds)).toEqual([pastMeetingId])
})

test('an organization’s support conversations leave with its notifications', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const supportThreadId = SupportThreadId.join(threadId)
  const orgScope = {orgIds: [customer.orgId]}

  const withNotifications = await historyOf(customer, {scope: orgScope, meetingTypes: []})
  const withoutNotifications = await historyOf(customer, {
    scope: orgScope,
    meetingTypes: ALL_MEETING_TYPES,
    includeNotifications: false
  })

  expect(idsAmong(withNotifications, [supportThreadId])).toEqual([supportThreadId])
  expect(idsAmong(withoutNotifications, [supportThreadId])).toEqual([])
})

test('a filtered cursor pages without a skip', async () => {
  const {viewer} = await setUpHistoryRows()
  const filterVariables = {
    scope: {teamIds: [viewer.teamId]},
    meetingTypes: ['teamPrompt'],
    includeNotifications: false
  }
  const teamHistory = await historyOf(viewer, filterVariables)
  const idsInOnePage = teamHistory.viewer.history.edges.map(({node}) => node!.id)

  expect(idsInOnePage).toHaveLength(2)
  expect(await walk(HISTORY, 'history', {cookie: viewer.cookie}, filterVariables, 1)).toEqual(
    idsInOnePage
  )
})

test.each(['teamIds', 'orgIds'] as const)(
  'a %s scope that asks for nothing is refused',
  async (listName) => {
    const viewer = await signUp()
    const scope = listName === 'teamIds' ? {teamIds: [viewer.teamId]} : {orgIds: [viewer.orgId]}

    expect(
      await errorOf(viewer, {first: 5, scope, meetingTypes: [], includeNotifications: false})
    ).toMatchObject({
      message: 'History needs meetings or notifications to show',
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
)

test.each<[string, (viewer: TestUser) => Promise<Record<string, unknown>>]>([
  ['no scope', async () => ({meetingTypes: ['retrospective']})],
  [
    'a Page scope',
    async (viewer) => ({
      scope: {pageIds: [await createPage(viewer.cookie, viewer.teamId)]},
      includeNotifications: true
    })
  ],
  ['support conversations', async () => ({scope: {supportThreads: true}, meetingTypes: []})]
])(
  'meetingTypes or includeNotifications without a team or organization is refused: %s',
  async (_scopeName, variablesFor) => {
    const viewer = await signUp()

    expect(await errorOf(viewer, {first: 5, ...(await variablesFor(viewer))})).toMatchObject({
      message: 'meetingTypes and includeNotifications need a team or organization scope',
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
)
