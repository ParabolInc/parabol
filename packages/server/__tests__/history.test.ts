import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {encodeKeysetCursor} from '../postgres/queries/keysetCursor'
import SupportThreadId from '../support/SupportThreadId'
import {CipherId} from '../utils/CipherId'
import {createPage, sendPublic, signUp} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {
  type Auth,
  impersonationTokenFor,
  insertNotifications,
  removeFromEveryTeam,
  send,
  setUpMentionTeam,
  startTeamPrompt,
  type TestUser,
  tokenFor
} from './notificationFixtures'
import {insertTimelineEvents, walk} from './scopedNotificationRows'
import {seedForNewCustomer, superUserCookie} from './supportTestHelpers'

afterAll(async () => {
  await getKysely().destroy()
})

const HISTORY = `
  query History($first: PositiveInt!, $after: String) {
    viewer {
      history(first: $first, after: $after) {
        edges {
          cursor
          node {
            __typename
            id
            createdAt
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

const TIMELINE = `
  query Timeline {
    viewer {
      timeline(first: 100) {
        edges {
          node {
            id
          }
        }
      }
    }
  }
`

const TEAMMATE_FIELD = (selection: string) => `
  query TeammateHistoryField($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        teamMembers {
          userId
          user {
            id
            ${selection}
          }
        }
      }
    }
  }
`

type HistoryNode = {__typename: string; id: string; createdAt: string}
type HistoryData = {
  viewer: {
    history: {
      edges: {cursor: string; node: HistoryNode | null}[]
      pageInfo: {hasNextPage: boolean; endCursor: string | null}
    }
  }
}

const historyOf = (
  user: TestUser,
  variables: Record<string, unknown> = {},
  auth: Auth = {cookie: user.cookie}
): Promise<HistoryData> => send(HISTORY, {first: 100, ...variables}, auth)

const timelineOf = async (user: TestUser): Promise<string[]> => {
  const data = await send(TIMELINE, {}, {cookie: user.cookie})
  return data.viewer.timeline.edges.map(({node}: {node: {id: string}}) => node.id)
}

const nodesAmong = (data: HistoryData, insertedIds: string[]) =>
  data.viewer.history.edges.flatMap(({node}) =>
    node && insertedIds.includes(node.id) ? [node] : []
  )

const idsAmong = (data: HistoryData, insertedIds: string[]) =>
  nodesAmong(data, insertedIds).map(({id}) => id)

const typenamesAmong = (data: HistoryData, insertedIds: string[]) =>
  nodesAmong(data, insertedIds).map(({__typename}) => __typename)

const typenames = (data: HistoryData) => data.viewer.history.edges.map(({node}) => node?.__typename)

const errorOf = async (user: TestUser, variables: Record<string, unknown>) =>
  (await sendPublic({query: HISTORY, variables, cookie: user.cookie})).errors?.[0]

const archivedRow = (viewer: TestUser) =>
  ({type: 'TEAM_ARCHIVED', teamId: viewer.teamId, archivorUserId: viewer.userId}) as const

const meetingRow = (viewer: TestUser, createdAt: string) =>
  ({createdAt, teamId: viewer.teamId, orgId: viewer.orgId}) as const

test('meetings and notifications come back in one list, newest first', async () => {
  const viewer = await signUp()
  const meetingId = await startTeamPrompt(viewer)
  const pageId = await createPage(viewer.cookie, viewer.teamId)
  const meetingIds = await insertTimelineEvents(viewer.userId, meetingId, [
    meetingRow(viewer, '2026-11-29T12:00:00.600000Z'),
    meetingRow(viewer, '2026-11-29T12:00:00.300000Z')
  ])
  const notificationIds = await insertNotifications(viewer.userId, [
    {...archivedRow(viewer), createdAt: '2026-11-29T12:00:00.500000Z'},
    {
      type: 'PAGE_ACCESS_GRANTED',
      pageId: CipherId.fromClient(pageId)[0],
      ownerId: viewer.userId,
      role: 'viewer',
      createdAt: '2026-11-29T12:00:00.200000Z'
    },
    {...archivedRow(viewer), createdAt: '2026-11-29T12:00:00.100000Z'}
  ])
  const [newerMeetingId, olderMeetingId] = meetingIds
  const [newerArchivedId, pageAccessId, olderArchivedId] = notificationIds
  const insertedIds = [...meetingIds, ...notificationIds]

  const firstPage = await historyOf(viewer)

  expect(idsAmong(firstPage, insertedIds)).toEqual([
    newerMeetingId,
    newerArchivedId,
    olderMeetingId,
    pageAccessId,
    olderArchivedId
  ])
  expect(typenamesAmong(firstPage, insertedIds)).toEqual([
    'TimelineEventTeamPromptComplete',
    'NotifyTeamArchived',
    'TimelineEventTeamPromptComplete',
    'NotifyPageAccessGranted',
    'NotifyTeamArchived'
  ])
  expect(firstPage.viewer.history.edges.every(({node}) => node !== null)).toBe(true)
})

test("a teammate's row for the same meeting stays out of your History", async () => {
  const {owner, member, meetingId} = await setUpMentionTeam()
  const [ownerRowId] = await insertTimelineEvents(owner.userId, meetingId, [
    meetingRow(owner, '2026-11-29T12:00:00.000000Z')
  ])
  const [memberRowId] = await insertTimelineEvents(member.userId, meetingId, [
    meetingRow(owner, '2026-11-29T12:00:00.000000Z')
  ])

  const memberHistory = await historyOf(member)

  expect(idsAmong(memberHistory, [ownerRowId!, memberRowId!])).toEqual([memberRowId])
})

test('rows sharing one timestamp across both sources page by id with nothing skipped or repeated', async () => {
  const viewer = await signUp()
  const meetingId = await startTeamPrompt(viewer)
  const prefix = generateUID()
  const createdAt = '2026-11-29T12:00:00.500000Z'
  await insertTimelineEvents(viewer.userId, meetingId, [
    {...meetingRow(viewer, createdAt), id: `${prefix}b`},
    {...meetingRow(viewer, createdAt), id: `${prefix}D`},
    {...meetingRow(viewer, createdAt), id: `${prefix}E`}
  ])
  await insertNotifications(viewer.userId, [
    {...archivedRow(viewer), id: `${prefix}a`, createdAt},
    {...archivedRow(viewer), id: `${prefix}B`, createdAt},
    {...archivedRow(viewer), id: `${prefix}C`, createdAt}
  ])
  const idsNewestFirst = ['b', 'a', 'E', 'D', 'C', 'B'].map((suffix) => `${prefix}${suffix}`)

  for (const pageSize of [1, 2, 3]) {
    const walkedIds = await walk(HISTORY, 'history', {cookie: viewer.cookie}, {}, pageSize)
    expect(walkedIds.filter((id) => idsNewestFirst.includes(id))).toEqual(idsNewestFirst)
  }
})

test('the endCursor keeps microseconds and leads to the next row', async () => {
  const viewer = await signUp()
  const meetingId = await startTeamPrompt(viewer)
  const [newestId, oldestId] = await insertTimelineEvents(viewer.userId, meetingId, [
    meetingRow(viewer, '2026-11-29T12:00:00.123456Z'),
    meetingRow(viewer, '2026-11-29T12:00:00.123000Z')
  ])
  const [middleId] = await insertNotifications(viewer.userId, [
    {...archivedRow(viewer), createdAt: '2026-11-29T12:00:00.123400Z'}
  ])
  const aboveInsertedRows = encodeKeysetCursor('2026-11-29T12:00:01.000000Z', 'a')

  const firstPage = await historyOf(viewer, {first: 1, after: aboveInsertedRows})
  const {endCursor} = firstPage.viewer.history.pageInfo

  expect(idsAmong(firstPage, [newestId!])).toEqual([newestId])
  expect(endCursor).toBe(encodeKeysetCursor('2026-11-29T12:00:00.123456Z', newestId!))
  const secondPage = await historyOf(viewer, {first: 1, after: endCursor})
  expect(secondPage.viewer.history.edges.map(({node}) => node!.id)).toEqual([middleId])
  const walkedIds = await walk(HISTORY, 'history', {cookie: viewer.cookie}, {}, 1)
  expect(walkedIds.filter((id) => [newestId, middleId, oldestId].includes(id))).toEqual([
    newestId,
    middleId,
    oldestId
  ])
})

test('an archived timeline event stays out of History', async () => {
  const viewer = await signUp()
  const meetingId = await startTeamPrompt(viewer)
  const [archivedId, activeId] = await insertTimelineEvents(viewer.userId, meetingId, [
    {...meetingRow(viewer, '2026-11-29T12:00:00.200000Z'), isActive: false},
    meetingRow(viewer, '2026-11-29T12:00:00.100000Z')
  ])

  const viewerHistory = await historyOf(viewer)

  expect(idsAmong(viewerHistory, [archivedId!, activeId!])).toEqual([activeId])
})

test('History lists past meetings only, not created-team or joined events', async () => {
  const viewer = await signUp()
  const meetingId = await startTeamPrompt(viewer)
  const [createdTeamId, joinedId, meetingRowId] = await insertTimelineEvents(
    viewer.userId,
    meetingId,
    [
      {...meetingRow(viewer, '2026-11-29T12:00:00.300000Z'), type: 'createdTeam'},
      {createdAt: '2026-11-29T12:00:00.200000Z', type: 'joinedParabol'},
      meetingRow(viewer, '2026-11-29T12:00:00.100000Z')
    ]
  )

  const viewerHistory = await historyOf(viewer)

  expect(
    (await timelineOf(viewer)).filter((id) => [createdTeamId, meetingRowId].includes(id))
  ).toHaveLength(2)
  expect(idsAmong(viewerHistory, [createdTeamId!, joinedId!, meetingRowId!])).toEqual([
    meetingRowId
  ])
  expect(typenames(viewerHistory)).not.toEqual(expect.arrayContaining(['TimelineEventTeamCreated']))
  expect(typenames(viewerHistory)).not.toEqual(
    expect.arrayContaining(['TimelineEventJoinedParabol'])
  )
})

test('someone who left every team still sees their notifications', async () => {
  const viewer = await signUp()
  const meetingId = await startTeamPrompt(viewer)
  const [kickedOutId] = await insertNotifications(viewer.userId, [
    {type: 'KICKED_OUT', teamId: viewer.teamId, evictorUserId: viewer.userId}
  ])
  const [timelineId] = await insertTimelineEvents(viewer.userId, meetingId, [
    meetingRow(viewer, '2026-11-29T12:00:00.000000Z')
  ])
  await removeFromEveryTeam(viewer.userId)

  const viewerHistory = await historyOf(viewer, {}, {bearerToken: await tokenFor(viewer.userId)})

  expect(idsAmong(viewerHistory, [kickedOutId!, timelineId!])).toEqual([kickedOutId])
})

test("an impersonation token reads the person's History", async () => {
  const viewer = await signUp()
  const meetingId = await startTeamPrompt(viewer)
  const meetingIds = await insertTimelineEvents(viewer.userId, meetingId, [
    meetingRow(viewer, '2026-11-29T12:00:00.200000Z')
  ])
  const notificationIds = await insertNotifications(viewer.userId, [
    {...archivedRow(viewer), createdAt: '2026-11-29T12:00:00.100000Z'}
  ])
  const insertedIds = [...meetingIds, ...notificationIds]

  const impersonatedHistory = await historyOf(
    viewer,
    {},
    {bearerToken: await impersonationTokenFor(viewer.userId)}
  )
  const ownHistory = await historyOf(viewer, {}, {bearerToken: await tokenFor(viewer.userId)})

  expect(idsAmong(impersonatedHistory, insertedIds)).toEqual(insertedIds)
  expect(idsAmong(impersonatedHistory, insertedIds)).toEqual(idsAmong(ownHistory, insertedIds))
})

test("a customer's History lists their support conversation, and their staff member's does not", async () => {
  const {customer, staff, threadId} = await seedForNewCustomer()
  const supportThreadId = SupportThreadId.join(threadId)

  const customerHistory = await historyOf(customer)
  const staffHistory = await historyOf(staff, {}, {cookie: superUserCookie(staff)})

  expect(nodesAmong(customerHistory, [supportThreadId])).toEqual([
    {__typename: 'SupportThread', id: supportThreadId, createdAt: expect.any(String)}
  ])
  expect(nodesAmong(staffHistory, [supportThreadId])).toEqual([])
})

test('timeline is unchanged', async () => {
  const viewer = await signUp()
  const meetingId = await startTeamPrompt(viewer)
  const [timelineId] = await insertTimelineEvents(viewer.userId, meetingId, [
    meetingRow(viewer, '2026-11-29T12:00:00.000000Z')
  ])

  expect(await timelineOf(viewer)).toContain(timelineId)
})

test.each([
  [0, expect.stringContaining('PositiveInt must be a whole number from 1')],
  [101, 'first must be between 1 and 100']
])('first %d is refused', async (first, message) => {
  const viewer = await signUp()

  expect(await errorOf(viewer, {first})).toMatchObject({
    message,
    extensions: {code: 'BAD_USER_INPUT'}
  })
})

test('a made-up cursor is refused', async () => {
  const viewer = await signUp()

  expect(await errorOf(viewer, {first: 5, after: 'not-a-cursor'})).toMatchObject({
    message: 'after must be an endCursor from history',
    extensions: {code: 'BAD_USER_INPUT'}
  })
})

test.each<[string, (viewer: TestUser) => Promise<string>]>([
  [
    'a personal access token',
    (viewer) => createPersonalAccessToken(['USERS_READ', 'MEETINGS_READ'], {cookie: viewer.cookie})
  ],
  [
    'a token limited to a team',
    (viewer) =>
      createPersonalAccessToken(['USERS_READ'], {
        cookie: viewer.cookie,
        grantedTeamIds: [viewer.teamId],
        grantedOrgIds: []
      })
  ]
])('%s cannot read History', async (_name, tokenOf) => {
  const viewer = await signUp()

  const res = await sendPublic({
    query: HISTORY,
    variables: {first: 5},
    bearerToken: await tokenOf(viewer)
  })

  expect(res.errors?.[0]).toMatchObject({
    message: 'This kind of access token cannot do this',
    extensions: {code: 'FORBIDDEN'}
  })
})

test.each([
  ['history', 'history(first: 5) { edges { cursor } }'],
  ['historyTeams', 'historyTeams { id }'],
  ['historyPages', 'historyPages(first: 5) { id }']
])("another person's %s is refused", async (fieldName, selection) => {
  const {owner, member, meetingId} = await setUpMentionTeam()
  const [memberRowId] = await insertTimelineEvents(member.userId, meetingId, [
    meetingRow(owner, '2026-11-29T12:00:00.000000Z')
  ])

  const {errors, data} = await sendPublic({
    query: TEAMMATE_FIELD(selection),
    variables: {teamId: owner.teamId},
    cookie: owner.cookie
  })

  expect(errors).toHaveLength(1)
  expect(errors[0]).toMatchObject({
    message: 'Viewer is incorrect user',
    extensions: {code: 'FORBIDDEN'}
  })
  expect(errors[0].path.at(-1)).toBe(fieldName)
  expect(JSON.stringify(data)).not.toContain(memberRowId!)
})
