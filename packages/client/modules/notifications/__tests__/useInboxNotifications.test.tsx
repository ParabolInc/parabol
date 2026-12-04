import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {useInboxNotifications_viewer$key} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import type {NotificationBurstCandidate} from '../getNotificationBurstCandidate'
import type {NotificationFacets} from '../getNotificationFacets'
import type {NotificationScope} from '../getNotificationScope'
import useInboxNotifications from '../useInboxNotifications'

let mockViewer: object

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockViewer
}))
jest.mock('../getNotificationFacets', () => ({
  __esModule: true,
  default: (node: {facets: NotificationFacets}) => node.facets
}))

let root: Root
let container: HTMLElement
let inbox: ReturnType<typeof useInboxNotifications>

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const viewerRef = {} as useInboxNotifications_viewer$key

const InboxProbe = () => {
  inbox = useInboxNotifications(viewerRef)
  return null
}

const readInbox = async (viewer: object) => {
  mockViewer = viewer
  await act(async () => root.render(<InboxProbe />))
  return inbox
}

const toEdge = (node: object | null) => ({node})

const noMeetingTeam: NotificationFacets = {
  meetingTeamId: null,
  searchText: '',
  scope: null,
  burstCandidate: null
}
const noTeams: {id: string}[] = []
const singlePage = {hasNextPage: false}

const meetingNotificationNodes = [
  {
    id: 'n1',
    status: 'UNREAD',
    type: 'DISCUSSION_MENTIONED',
    createdAt: '2026-12-03T10:00:00.000Z',
    facets: {...noMeetingTeam, meetingTeamId: 'team2'}
  },
  {
    id: 'n2',
    status: 'UNREAD',
    type: 'KICKED_OUT',
    createdAt: '2026-12-02T10:00:00.000Z',
    facets: noMeetingTeam
  },
  {
    id: 'n3',
    status: 'READ',
    type: 'MEETING_STAGE_TIME_LIMIT_END',
    createdAt: '2026-12-01T10:00:00.000Z',
    facets: {...noMeetingTeam, meetingTeamId: 'team1'}
  }
]

test('drops edges with no node and types the page can’t show, keeping order', async () => {
  const taskInvolves = {
    id: 'n1',
    status: 'UNREAD',
    type: 'TASK_INVOLVES',
    createdAt: '2026-12-03T10:00:00.000Z',
    facets: noMeetingTeam
  }
  const mentioned = {
    id: 'n2',
    status: 'UNREAD',
    type: 'MENTIONED',
    createdAt: '2026-12-02T10:00:00.000Z'
  }
  const kickedOut = {
    id: 'n3',
    status: 'READ',
    type: 'KICKED_OUT',
    createdAt: '2026-12-01T10:00:00.000Z',
    facets: noMeetingTeam
  }
  const {notifications, unreadNotificationCount} = await readInbox({
    unreadNotificationCount: 7,
    teams: noTeams,
    notificationList: {
      edges: [taskInvolves, null, mentioned, kickedOut].map(toEdge),
      pageInfo: singlePage
    }
  })
  expect(notifications.map(({id}) => id)).toEqual(['n1', 'n3'])
  expect(notifications.map(({status}) => status)).toEqual(['UNREAD', 'READ'])
  expect(notifications.map(({notificationRef}) => notificationRef)).toEqual([
    taskInvolves,
    kickedOut
  ])
  expect(unreadNotificationCount).toBe(7)
})

test('keeps the same notifications list across a render with the same data', async () => {
  const viewer = {
    unreadNotificationCount: 1,
    teams: noTeams,
    notificationList: {
      edges: [
        toEdge({
          id: 'n1',
          status: 'UNREAD',
          type: 'TASK_INVOLVES',
          createdAt: '2026-12-03T10:00:00.000Z',
          facets: noMeetingTeam
        })
      ],
      pageInfo: singlePage
    }
  }
  const {notifications: firstNotifications} = await readInbox(viewer)
  const {notifications: secondNotifications} = await readInbox(viewer)
  expect(secondNotifications).toBe(firstNotifications)
  const {notifications: changedNotifications} = await readInbox({
    ...viewer,
    notificationList: {...viewer.notificationList, edges: [...viewer.notificationList.edges]}
  })
  expect(changedNotifications).not.toBe(firstNotifications)
  expect(changedNotifications).toEqual(firstNotifications)
})

test('an Inbox with no edges gives no notifications', async () => {
  const {notifications, unreadNotificationCount, newestLoadedCreatedAt} = await readInbox({
    unreadNotificationCount: 0,
    teams: noTeams,
    notificationList: {edges: [], pageInfo: singlePage}
  })
  expect(notifications).toEqual([])
  expect(unreadNotificationCount).toBe(0)
  expect(newestLoadedCreatedAt).toBeNull()
})

test('drops a meeting notification about a team the viewer has left, and keeps the team’s notices', async () => {
  const {notifications, leftTeamNotificationIds} = await readInbox({
    unreadNotificationCount: 2,
    teams: [{id: 'team1'}],
    notificationList: {edges: meetingNotificationNodes.map(toEdge), pageInfo: singlePage}
  })
  expect(notifications.map(({id}) => id)).toEqual(['n2', 'n3'])
  expect([...leftTeamNotificationIds]).toEqual(['n1'])
})

test('shows that meeting notification again once the viewer rejoins its team', async () => {
  const notificationList = {edges: meetingNotificationNodes.map(toEdge), pageInfo: singlePage}
  const {notifications: notificationsBeforeRejoining} = await readInbox({
    unreadNotificationCount: 2,
    teams: [{id: 'team1'}],
    notificationList
  })
  expect(notificationsBeforeRejoining.map(({id}) => id)).toEqual(['n2', 'n3'])
  const {
    notifications: notificationsAfterRejoining,
    leftTeamNotificationIds,
    viewerTeamIds
  } = await readInbox({
    unreadNotificationCount: 2,
    teams: [{id: 'team1'}, {id: 'team2'}],
    notificationList
  })
  expect(notificationsAfterRejoining.map(({id}) => id)).toEqual(['n1', 'n2', 'n3'])
  expect([...leftTeamNotificationIds]).toEqual([])
  expect([...viewerTeamIds]).toEqual(['team1', 'team2'])
})

test('drops a meeting notification as soon as the viewer leaves its team', async () => {
  const notificationList = {edges: meetingNotificationNodes.map(toEdge), pageInfo: singlePage}
  const {notifications: notificationsOnBothTeams} = await readInbox({
    unreadNotificationCount: 2,
    teams: [{id: 'team1'}, {id: 'team2'}],
    notificationList
  })
  expect(notificationsOnBothTeams.map(({id}) => id)).toEqual(['n1', 'n2', 'n3'])
  const {notifications: notificationsAfterLeaving, leftTeamNotificationIds} = await readInbox({
    unreadNotificationCount: 2,
    teams: [{id: 'team1'}],
    notificationList
  })
  expect(notificationsAfterLeaving.map(({id}) => id)).toEqual(['n2', 'n3'])
  expect([...leftTeamNotificationIds]).toEqual(['n1'])
  expect(notificationsAfterLeaving).toEqual(notificationsOnBothTeams.slice(1))
  notificationsAfterLeaving.forEach(({notificationRef}, index) => {
    expect(notificationRef).toBe(notificationsOnBothTeams[index + 1]!.notificationRef)
  })
})

test('names the newest loaded notification’s time, counting types the page can’t show', async () => {
  const {newestLoadedCreatedAt} = await readInbox({
    unreadNotificationCount: 1,
    teams: noTeams,
    notificationList: {
      edges: [
        null,
        {
          id: 'n1',
          status: 'UNREAD',
          type: 'PAGE_MENTIONED',
          createdAt: '2026-12-03T10:00:00.123Z'
        },
        {
          id: 'n2',
          status: 'READ',
          type: 'TASK_INVOLVES',
          createdAt: '2026-12-02T10:00:00.000Z',
          facets: noMeetingTeam
        }
      ].map(toEdge),
      pageInfo: singlePage
    }
  })
  expect(newestLoadedCreatedAt).toBe('2026-12-03T10:00:00.123Z')
})

test('names the newest loaded notification’s time when a newer one is not first', async () => {
  const {newestLoadedCreatedAt} = await readInbox({
    unreadNotificationCount: 2,
    teams: noTeams,
    notificationList: {
      edges: [
        {
          id: 'n1',
          status: 'UNREAD',
          type: 'TASK_INVOLVES',
          createdAt: '2026-12-03T10:00:00.000Z',
          facets: noMeetingTeam
        },
        {
          id: 'n2',
          status: 'UNREAD',
          type: 'TASK_INVOLVES',
          createdAt: '2026-12-03T10:00:00.500Z',
          facets: noMeetingTeam
        }
      ].map(toEdge),
      pageInfo: singlePage
    }
  })
  expect(newestLoadedCreatedAt).toBe('2026-12-03T10:00:00.500Z')
})

test('says when the list stops at the cap', async () => {
  const {hasMoreThanCap} = await readInbox({
    unreadNotificationCount: 0,
    teams: noTeams,
    notificationList: {edges: [], pageInfo: {hasNextPage: true}}
  })
  expect(hasMoreThanCap).toBe(true)
  const {hasMoreThanCap: hasMoreThanCapWhenComplete} = await readInbox({
    unreadNotificationCount: 0,
    teams: noTeams,
    notificationList: {edges: [], pageInfo: singlePage}
  })
  expect(hasMoreThanCapWhenComplete).toBe(false)
})

test('carries each row’s search text', async () => {
  const {notifications} = await readInbox({
    unreadNotificationCount: 2,
    teams: [{id: 'team1'}],
    notificationList: {
      edges: [
        {
          id: 'n1',
          status: 'UNREAD',
          type: 'RESPONSE_MENTIONED',
          createdAt: '2026-12-03T10:00:00.000Z',
          facets: {
            ...noMeetingTeam,
            meetingTeamId: 'team1',
            searchText: 'Lee Park\nDaily Standup\nC Team'
          }
        },
        {
          id: 'n2',
          status: 'READ',
          type: 'PROMPT_TO_JOIN_ORG',
          createdAt: '2026-12-02T10:00:00.000Z',
          facets: {...noMeetingTeam, searchText: 'acme.co'}
        }
      ].map(toEdge),
      pageInfo: singlePage
    }
  })
  expect(notifications.map(({id, searchText}) => [id, searchText])).toEqual([
    ['n1', 'Lee Park\nDaily Standup\nC Team'],
    ['n2', 'acme.co']
  ])
})

test('carries each row’s scope', async () => {
  const cTeamScope: NotificationScope = {kind: 'team', option: {id: 'team1', name: 'C Team'}}
  const joinScope: NotificationScope = {kind: 'organization', option: null}
  const {notifications} = await readInbox({
    unreadNotificationCount: 2,
    teams: [{id: 'team1'}],
    notificationList: {
      edges: [
        {
          id: 'n1',
          status: 'UNREAD',
          type: 'RESPONSE_MENTIONED',
          createdAt: '2026-12-03T10:00:00.000Z',
          facets: {...noMeetingTeam, meetingTeamId: 'team1', scope: cTeamScope}
        },
        {
          id: 'n2',
          status: 'READ',
          type: 'PROMPT_TO_JOIN_ORG',
          createdAt: '2026-12-02T10:00:00.000Z',
          facets: {...noMeetingTeam, scope: joinScope}
        }
      ].map(toEdge),
      pageInfo: singlePage
    }
  })
  expect(notifications.map(({id, scope}) => [id, scope])).toEqual([
    ['n1', cTeamScope],
    ['n2', joinScope]
  ])
})

test('each row carries its time and burst candidate, and no burst yet', async () => {
  const designRemoval: NotificationBurstCandidate = {
    evictorId: 'user2',
    organizationId: 'org1',
    organizationName: 'Acme',
    teamName: 'Design'
  }
  const {notifications} = await readInbox({
    unreadNotificationCount: 1,
    teams: noTeams,
    notificationList: {
      edges: [
        {
          id: 'n1',
          status: 'UNREAD',
          type: 'KICKED_OUT',
          createdAt: '2026-12-03T10:00:00.000Z',
          facets: {...noMeetingTeam, burstCandidate: designRemoval}
        },
        {
          id: 'n2',
          status: 'READ',
          type: 'TASK_INVOLVES',
          createdAt: '2026-12-02T10:00:00.000Z',
          facets: noMeetingTeam
        }
      ].map(toEdge),
      pageInfo: singlePage
    }
  })
  expect(
    notifications.map(({id, createdAt, burstCandidate, burst}) => [
      id,
      createdAt,
      burstCandidate,
      burst
    ])
  ).toEqual([
    ['n1', '2026-12-03T10:00:00.000Z', designRemoval, null],
    ['n2', '2026-12-02T10:00:00.000Z', null, null]
  ])
})
