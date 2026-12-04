import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import useInboxFilters from '../useInboxFilters'

let root: Root
let container: HTMLElement
let inboxFilters: ReturnType<typeof useInboxFilters>

const InboxFiltersProbe = () => {
  inboxFilters = useInboxFilters()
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
    routes: {'/notifications': <InboxFiltersProbe />},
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

const everyScope = {kind: 'all'}

test('refining replaces the entry, keeps the selection and other params, and carries the arrival key', async () => {
  const {router} = await renderProbe('/notifications?notification=n1&other=x')
  const firstEntryKey = router.state.location.state.__TSR_key
  expect(firstEntryKey).toEqual(expect.any(String))
  expect(inboxFilters.rawFilters).toEqual({query: '', scope: everyScope})
  await settle(() => inboxFilters.refineInbox({q: 'ana'}))
  const {location} = router.state
  expect(location.search).toEqual({notification: 'n1', other: 'x', q: 'ana'})
  expect(router.history.length).toBe(1)
  expect(location.state.__TSR_key).not.toBe(firstEntryKey)
  expect(location.state.notificationsArrivalKey).toBe(firstEntryKey)
  expect(inboxFilters.rawFilters).toEqual({query: 'ana', scope: everyScope})
  await settle(() => inboxFilters.refineInbox({q: 'ana lopez'}))
  expect(router.state.location.state.notificationsArrivalKey).toBe(firstEntryKey)
})

test('picking a scope writes its kind and id, drops every other kind’s id, and reads them back', async () => {
  const {router} = await renderProbe(
    '/notifications?notification=n1&about=page&pageId=page%3A1&orgId=o1'
  )
  expect(inboxFilters.rawFilters.scope).toEqual({kind: 'page', id: 'page:1'})
  await settle(() => inboxFilters.refineInbox({scope: {kind: 'team', id: 't1'}}))
  expect(router.state.location.search).toEqual({
    notification: 'n1',
    about: 'team',
    teamId: 't1'
  })
  expect(router.state.location.searchStr).toBe('?notification=n1&about=team&teamId=t1')
  expect(router.history.length).toBe(1)
  expect(inboxFilters.rawFilters).toEqual({query: '', scope: {kind: 'team', id: 't1'}})
})

test('picking a scope keeps the search', async () => {
  const {router} = await renderProbe('/notifications?q=maya&about=team&teamId=t1')
  await settle(() => inboxFilters.refineInbox({scope: {kind: 'page', id: null}}))
  expect(router.state.location.search).toEqual({q: 'maya', about: 'page'})
  expect(inboxFilters.rawFilters).toEqual({query: 'maya', scope: {kind: 'page', id: null}})
})

test('typing a search keeps the picked scope', async () => {
  const {router} = await renderProbe('/notifications?about=team&teamId=t1')
  await settle(() => inboxFilters.refineInbox({q: 'x'}))
  expect(router.state.location.search).toEqual({about: 'team', teamId: 't1', q: 'x'})
  expect(inboxFilters.rawFilters).toEqual({query: 'x', scope: {kind: 'team', id: 't1'}})
})

test('clearing drops search and scope and keeps the selection', async () => {
  const {router} = await renderProbe(
    '/notifications?notification=n1&q=ana&about=team&teamId=t1&orgId=o1&pageId=page%3A1'
  )
  expect(inboxFilters.rawFilters).toEqual({query: 'ana', scope: {kind: 'team', id: 't1'}})
  await settle(() => inboxFilters.clearInboxFilters())
  expect(router.state.location.search).toEqual({notification: 'n1'})
  expect(router.state.location.searchStr).toBe('?notification=n1')
  expect(router.history.length).toBe(1)
  expect(inboxFilters.rawFilters).toEqual({query: '', scope: everyScope})
})

test('only the search and the scope reach the URL, whatever else the changes carry', async () => {
  const {router} = await renderProbe('/notifications?notification=n1')
  const changesWithStrayKeys = {
    q: 'ana',
    scope: {kind: 'team', id: 't1'} as const,
    pageId: 'page:9',
    notification: 'n7'
  }
  await settle(() => inboxFilters.refineInbox(changesWithStrayKeys))
  expect(router.state.location.search).toEqual({
    notification: 'n1',
    q: 'ana',
    about: 'team',
    teamId: 't1'
  })
  expect(router.state.location.searchStr).toBe('?notification=n1&q=ana&about=team&teamId=t1')
})
