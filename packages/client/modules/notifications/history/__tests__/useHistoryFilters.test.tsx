import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import useHistoryFilters from '../useHistoryFilters'

let root: Root
let container: HTMLElement
let historyFilters: ReturnType<typeof useHistoryFilters>

const HistoryFiltersProbe = () => {
  historyFilters = useHistoryFilters()
  return null
}

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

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
  destroyTestRouters()
  container.remove()
})

const renderProbe = async (initialEntry: string) => {
  const router = createTestRouter({
    routes: {'/notifications/history': <HistoryFiltersProbe />},
    initialEntry
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return {router}
}

const settle = (change: () => void) =>
  act(async () => {
    change()
    await sleep(10)
  })

test('reads the picked kind and id from the URL', async () => {
  await renderProbe('/notifications/history?about=team&teamId=t1')
  expect(historyFilters.scope).toEqual({kind: 'team', id: 't1'})
})

test('with nothing in the URL the scope is everything', async () => {
  await renderProbe('/notifications/history')
  expect(historyFilters.scope).toEqual({kind: 'all'})
})

test('refining replaces the entry, keeps the notification and drops every other kind’s id', async () => {
  const {router} = await renderProbe('/notifications/history?notification=n1&about=page&pageId=p1')
  await settle(() => historyFilters.refineHistory({kind: 'team', id: 't1'}))
  expect(router.state.location.pathname).toBe('/notifications/history')
  expect(router.state.location.search).toEqual({
    notification: 'n1',
    about: 'team',
    teamId: 't1'
  })
  expect(router.history.length).toBe(1)
  expect(historyFilters.scope).toEqual({kind: 'team', id: 't1'})
  await settle(() => historyFilters.refineHistory({kind: 'organization', id: null}))
  expect(router.state.location.search).toEqual({notification: 'n1', about: 'organization'})
})

test('clearing the filters returns to everything and keeps the notification', async () => {
  const {router} = await renderProbe('/notifications/history?notification=n1&about=team&teamId=t1')
  await settle(() => historyFilters.clearHistoryFilters())
  expect(router.state.location.search).toEqual({notification: 'n1'})
  expect(router.history.length).toBe(1)
  expect(historyFilters.scope).toEqual({kind: 'all'})
})

test.each([
  {change: 'picking a team from its kind', entry: 'about=team', next: {kind: 'team', id: 't1'}},
  {change: 'picking another team', entry: 'about=team&teamId=t1', next: {kind: 'team', id: 't2'}},
  {
    change: 'picking an organization over a team',
    entry: 'about=team&teamId=t1',
    next: {kind: 'organization', id: 'o1'}
  },
  {change: 'the X on a picked team', entry: 'about=team&teamId=t1', next: {kind: 'team', id: null}},
  {change: 'All from a picked team', entry: 'about=team&teamId=t1', next: {kind: 'all'}},
  {change: 'a picked Page', entry: 'about=page&pageId=p1', next: {kind: 'page', id: 'p2'}}
] as const)(
  '$change reloads History, and keeps the open meeting and the notification',
  async ({entry, next}) => {
    const {router} = await renderProbe(`/notifications/history?${entry}&meeting=e1&notification=n1`)
    await settle(() => historyFilters.refineHistory(next))
    expect(router.state.location.search).toMatchObject({meeting: 'e1', notification: 'n1'})
  }
)

test('clearing the filters from a picked team keeps an open meeting', async () => {
  const {router} = await renderProbe('/notifications/history?about=team&teamId=t1&meeting=e1')
  await settle(() => historyFilters.clearHistoryFilters())
  expect(router.state.location.search).toEqual({meeting: 'e1'})
})

test.each([
  {change: 'picking a kind with no id', entry: 'meeting=e1', next: {kind: 'team', id: null}},
  {
    change: 'moving from one kind to another with no id',
    entry: 'about=team&meeting=e1',
    next: {kind: 'page', id: null}
  },
  {change: 'clearing nothing', entry: 'meeting=e1', next: {kind: 'all'}}
] as const)('$change loads nothing new, so an open meeting stays', async ({entry, next}) => {
  const {router} = await renderProbe(`/notifications/history?${entry}`)
  await settle(() => historyFilters.refineHistory(next))
  expect(router.state.location.search).toMatchObject({meeting: 'e1'})
})

test('picking another team drops show; picking the same team keeps it', async () => {
  const {router} = await renderProbe(
    '/notifications/history?about=team&teamId=t1&show=poker,retrospective&meeting=e1'
  )
  await settle(() => historyFilters.refineHistory({kind: 'team', id: 't1'}))
  expect(router.state.location.search).toEqual({
    about: 'team',
    teamId: 't1',
    show: 'poker,retrospective',
    meeting: 'e1'
  })
  await settle(() => historyFilters.refineHistory({kind: 'team', id: 't2'}))
  expect(router.state.location.search).toEqual({about: 'team', teamId: 't2', meeting: 'e1'})
})

test.each([
  {change: 'nothing picked', next: {kind: 'team', id: null}, search: {about: 'team'}},
  {
    change: 'an organization',
    next: {kind: 'organization', id: 'o1'},
    search: {about: 'organization', orgId: 'o1'}
  },
  {change: 'a Page', next: {kind: 'page', id: 'p1'}, search: {about: 'page', pageId: 'p1'}}
] as const)('show goes when the team scope becomes $change', async ({next, search}) => {
  const {router} = await renderProbe('/notifications/history?about=team&teamId=t1&show=poker')
  await settle(() => historyFilters.refineHistory(next))
  expect(router.state.location.search).toEqual(search)
})

test('an organization keeps its show when the same organization is picked again', async () => {
  const {router} = await renderProbe(
    '/notifications/history?about=organization&orgId=o1&show=meetings'
  )
  await settle(() => historyFilters.refineHistory({kind: 'organization', id: 'o1'}))
  expect(router.state.location.search).toEqual({
    about: 'organization',
    orgId: 'o1',
    show: 'meetings'
  })
  await settle(() => historyFilters.refineHistory({kind: 'organization', id: 'o2'}))
  expect(router.state.location.search).toEqual({about: 'organization', orgId: 'o2'})
})

test('a show with no scope in the URL goes with the next refinement', async () => {
  const {router} = await renderProbe('/notifications/history?show=poker')
  await settle(() => historyFilters.refineHistory({kind: 'team', id: 't1'}))
  expect(router.state.location.search).toEqual({about: 'team', teamId: 't1'})
})

test('clearing the filters drops show', async () => {
  const {router} = await renderProbe(
    '/notifications/history?about=team&teamId=t1&show=poker&notification=n1'
  )
  await settle(() => historyFilters.clearHistoryFilters())
  expect(router.state.location.search).toEqual({notification: 'n1'})
})
