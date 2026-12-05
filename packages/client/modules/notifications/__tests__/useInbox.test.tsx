import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act, useReducer} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {useInboxNotifications_viewer$key} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import useInbox, {type InboxView} from '../useInbox'
import type {InboxNotification} from '../useInboxNotifications'
import makeInboxNotification from './makeInboxNotification'

const mockNotifications = [
  makeInboxNotification('n1', 'READ', {
    searchText: 'Maya Lopez',
    scope: {kind: 'team', option: {id: 't1', name: 'C Team'}}
  }),
  makeInboxNotification('n2', 'UNREAD', {
    searchText: 'Ana Ruiz',
    scope: {kind: 'team', option: {id: 't2', name: 'Platform'}}
  }),
  makeInboxNotification('n3', 'UNREAD', {
    searchText: 'Maya Chen',
    scope: {kind: 'page', option: {id: 'page:1', name: 'Roadmap'}}
  })
]
const mockViewerTeamIds = new Set(['t1'])

jest.mock('../useInboxNotifications', () => ({
  __esModule: true,
  default: () => ({
    notifications: mockNotifications,
    unreadNotificationCount: 2,
    viewerTeamIds: mockViewerTeamIds,
    leftTeamNotificationIds: new Set(),
    hasMoreThanCap: false,
    newestLoadedCreatedAt: null
  })
}))

const viewerRef = {} as useInboxNotifications_viewer$key
const inboxViews: InboxView[] = []
let rerenderProbe = () => {}

const InboxProbe = () => {
  const [, rerender] = useReducer((renderCount: number) => renderCount + 1, 0)
  rerenderProbe = rerender
  inboxViews.push(useInbox(viewerRef, null))
  return null
}

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  inboxViews.length = 0
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const readInbox = async (initialEntry: string) => {
  const router = createTestRouter({routes: {'/notifications': <InboxProbe />}, initialEntry})
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return inboxViews.at(-1)!
}

const getIds = (notifications: readonly InboxNotification[]) => notifications.map(({id}) => id)

test('sections and rows come from the matching rows, and unread is over every row', async () => {
  const inboxView = await readInbox('/notifications?q=lopez')
  expect(inboxView.filters).toEqual({query: 'lopez', scope: {kind: 'all'}})
  expect(inboxView.isFiltered).toBe(true)
  expect(inboxView.filteredByLabel).toBe('Filtered by “lopez”')
  expect(getIds(inboxView.sections.unread)).toEqual([])
  expect(getIds(inboxView.sections.read)).toEqual(['n1'])
  expect(getIds(inboxView.displayedNotifications)).toEqual(['n1'])
  expect(inboxView.hasUnread).toBe(true)
})

test('nothing in the URL is not filtered', async () => {
  const inboxView = await readInbox('/notifications')
  expect(inboxView.filters).toEqual({query: '', scope: {kind: 'all'}})
  expect(inboxView.isFiltered).toBe(false)
  expect(getIds(inboxView.displayedNotifications)).toEqual(['n2', 'n3', 'n1'])
})

test('offers the loaded rows’ scopes, teams only while the viewer is on them', async () => {
  const inboxView = await readInbox('/notifications')
  expect(inboxView.scopeOptionsByKind).toEqual({
    organization: [],
    team: [{id: 't1', name: 'C Team'}],
    page: [{id: 'page:1', name: 'Roadmap'}]
  })
})

test('a picked scope counts as filtered', async () => {
  const inboxView = await readInbox('/notifications?about=team&teamId=t1')
  expect(inboxView.filters).toEqual({query: '', scope: {kind: 'team', id: 't1'}})
  expect(inboxView.isFiltered).toBe(true)
  expect(inboxView.filteredByLabel).toBe('Filtered by Team: C Team')
  expect(getIds(inboxView.displayedNotifications)).toEqual(['n1'])
})

test('a picked team the viewer isn’t on reads as all teams', async () => {
  const inboxView = await readInbox('/notifications?about=team&teamId=gone')
  expect(inboxView.filters).toEqual({query: '', scope: {kind: 'team', id: null}})
  expect(inboxView.isFiltered).toBe(true)
  expect(inboxView.filteredByLabel).toBe('Filtered by Team')
  expect(getIds(inboxView.displayedNotifications)).toEqual(['n2', 'n1'])
})

test('a render with the same search keeps the same filters, options and rows', async () => {
  const firstView = await readInbox('/notifications?q=maya&about=team&teamId=gone')
  expect(getIds(firstView.displayedNotifications)).toEqual(['n1'])
  await act(async () => rerenderProbe())
  const secondView = inboxViews.at(-1)!
  expect(secondView).not.toBe(firstView)
  expect(secondView.filters).toBe(firstView.filters)
  expect(secondView.scopeOptionsByKind).toBe(firstView.scopeOptionsByKind)
  expect(secondView.displayedNotifications).toBe(firstView.displayedNotifications)
})
