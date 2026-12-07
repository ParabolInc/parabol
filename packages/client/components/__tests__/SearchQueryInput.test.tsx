import '../../tiptap/extensions/__tests__/installHappyDom'
import {Outlet, RouterProvider} from '@tanstack/react-router'
import {act, createRef} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../routing/__tests__/testRouter'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import typeIntoInput from '../../utils/__tests__/typeIntoInput'
import sleep from '../../utils/sleep'
import SearchQueryInput from '../SearchQueryInput'

let root: Root
let container: HTMLElement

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

test('Back onto an earlier search shows it in the box and leaves the URL alone', async () => {
  const router = createTestRouter({
    routes: {'/admin/support': <SearchQueryInput label='Search orgs, people, threads' />},
    initialEntry: '/admin/support?q=acme'
  })
  router.history.push('/admin/support?q=beta')
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  const searchBox = container.querySelector('input')!
  expect(searchBox.value).toBe('beta')

  await act(async () => {
    router.history.back()
    await sleep(600)
  })
  expect(router.state.location.search).toEqual({q: 'acme'})
  expect(searchBox.value).toBe('acme')
})

test('two quick Backs land on the earlier search and keep it', async () => {
  const router = createTestRouter({
    routes: {'/admin/support': <SearchQueryInput label='Search orgs, people, threads' />},
    initialEntry: '/admin/support?q=beta'
  })
  router.history.push('/admin/support?q=acme')
  router.history.push('/admin/support?q=beta')
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  const searchBox = container.querySelector('input')!

  await act(async () => {
    router.history.back()
    await sleep(50)
  })
  await act(async () => {
    router.history.back()
    await sleep(600)
  })
  expect(router.state.location.search).toEqual({q: 'beta'})
  expect(searchBox.value).toBe('beta')
})

test('carries the history state it is given when it writes', async () => {
  const router = createTestRouter({
    routes: {
      '/notifications': (
        <SearchQueryInput
          label='Search Inbox'
          historyState={() => ({prevCategory: 'search-test'})}
        />
      )
    },
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  const searchBox = container.querySelector('input')!

  await act(async () => {
    typeIntoInput(searchBox, 'acme ')
    await sleep(50)
  })
  expect(router.state.location.search).toEqual({q: 'acme'})
  expect(router.state.location.state.prevCategory).toBe('search-test')
})

test('a search still waiting to be written stays off the page being opened', async () => {
  let finishLoadingMeetings = () => {}
  const meetingsLoading = new Promise<void>((resolve) => {
    finishLoadingMeetings = resolve
  })
  const router = createTestRouter({
    routes: {'/notifications': <SearchQueryInput label='Search Inbox' />, '/meetings': <div />},
    initialEntry: '/notifications',
    loaders: {'/meetings': () => meetingsLoading}
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  await act(async () => {
    typeIntoInput(container.querySelector('input')!, 'ana')
    await sleep(10)
  })
  let meetingsNavigation = Promise.resolve()
  await act(async () => {
    meetingsNavigation = router.navigate({to: '/meetings'})
    await sleep(600)
  })
  expect(container.querySelector('input')).not.toBeNull()
  expect(router.state.location.href).toBe('/meetings')
  await act(async () => {
    finishLoadingMeetings()
    await meetingsNavigation
    await sleep(10)
  })
  expect(container.querySelector('input')).toBeNull()
  expect(router.state.location.href).toBe('/meetings')
})

test('a search typed while a thread opens on the same page is written once it opens', async () => {
  let finishLoadingThread = () => {}
  const threadLoading = new Promise<void>((resolve) => {
    finishLoadingThread = resolve
  })
  const router = createTestRouter({
    routes: {'/admin/support': <div />, '/admin/support/$threadId': <div />},
    rootComponent: () => (
      <>
        <SearchQueryInput label='Search orgs, people, threads' />
        <Outlet />
      </>
    ),
    initialEntry: '/admin/support',
    loaders: {'/admin/support/$threadId': () => threadLoading}
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  await act(async () => {
    typeIntoInput(container.querySelector('input')!, 'acme')
    await sleep(10)
  })
  let threadNavigation = Promise.resolve()
  await act(async () => {
    threadNavigation = router.navigate({href: '/admin/support/t1'})
    await sleep(600)
  })
  expect(router.state.location.href).toBe('/admin/support/t1')
  await act(async () => {
    finishLoadingThread()
    await threadNavigation
    await sleep(10)
  })
  expect(router.state.location.href).toBe('/admin/support/t1?q=acme')
})

test('the input takes the ref it is given', async () => {
  const searchBoxRef = createRef<HTMLInputElement>()
  const router = createTestRouter({
    routes: {'/notifications': <SearchQueryInput label='Search Inbox' inputRef={searchBoxRef} />},
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  expect(searchBoxRef.current).toBe(container.querySelector('input'))
})

test('the label is the input’s accessible name and its placeholder', async () => {
  const router = createTestRouter({
    routes: {'/notifications': <SearchQueryInput label='Search Inbox' />},
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  const searchBox = container.querySelector('input')!
  expect(searchBox.getAttribute('aria-label')).toBe('Search Inbox')
  expect(searchBox.getAttribute('placeholder')).toBe('Search Inbox')
})
