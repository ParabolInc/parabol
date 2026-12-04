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

test('refining replaces the entry, keeps the selection and other params, and carries the arrival key', async () => {
  const {router} = await renderProbe('/notifications?notification=n1&other=x')
  const firstEntryKey = router.state.location.state.__TSR_key
  expect(firstEntryKey).toEqual(expect.any(String))
  expect(inboxFilters.filters).toEqual({query: ''})
  expect(inboxFilters.isFiltered).toBe(false)
  await settle(() => inboxFilters.refineInbox({q: 'ana'}))
  const {location} = router.state
  expect(location.search).toEqual({notification: 'n1', other: 'x', q: 'ana'})
  expect(router.history.length).toBe(1)
  expect(location.state.__TSR_key).not.toBe(firstEntryKey)
  expect(location.state.notificationsArrivalKey).toBe(firstEntryKey)
  expect(inboxFilters.filters).toEqual({query: 'ana'})
  expect(inboxFilters.isFiltered).toBe(true)
  await settle(() => inboxFilters.refineInbox({q: 'ana lopez'}))
  expect(router.state.location.state.notificationsArrivalKey).toBe(firstEntryKey)
})

test('clearing drops the search and keeps the selection', async () => {
  const {router} = await renderProbe('/notifications?notification=n1&q=ana')
  expect(inboxFilters.isFiltered).toBe(true)
  await settle(() => inboxFilters.clearInboxFilters())
  expect(router.state.location.search).toEqual({notification: 'n1'})
  expect(router.history.length).toBe(1)
  expect(inboxFilters.filters).toEqual({query: ''})
  expect(inboxFilters.isFiltered).toBe(false)
})
