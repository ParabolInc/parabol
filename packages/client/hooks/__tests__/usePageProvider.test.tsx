import {Outlet, RouterProvider, useLocation} from '@tanstack/react-router'
import {Window} from 'happy-dom'
import {Suspense} from 'react'
import {createRoot} from 'react-dom/client'
import * as Y from 'yjs'
import {createTestRouter, destroyTestRouters} from '../../routing/__tests__/testRouter'
import '../../tiptap/__tests__/mockWebSocket'
import {providerManager} from '../../tiptap/providerManager'
import {usePageProvider} from '../usePageProvider'

jest.mock('../../Atmosphere', () => ({
  __esModule: true,
  default: {closeHandlers: new Set(), current: null}
}))
jest.mock('../useAtmosphere', () => ({
  __esModule: true,
  default: () => ({commitUpdate: jest.fn()})
}))

const happyWindow = new Window({url: 'https://parabol.test/'})
const tick = () => new Promise((resolve) => setTimeout(resolve, 10))
const waitUntil = async (isDone: () => boolean, timeoutMs = 1000) => {
  const deadline = Date.now() + timeoutMs
  while (!isDone() && Date.now() < deadline) await tick()
}
const getCount = (documentName: string) => providerManager.providers[documentName]?.count ?? 0
const getProvider = (name: string) => providerManager.providers[name]!.provider

beforeAll(() => {
  Object.assign(globalThis, {
    window: happyWindow,
    document: happyWindow.document,
    self: happyWindow
  })
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

afterEach(() => {
  destroyTestRouters()
  Object.values(providerManager.providers).forEach((entry) => {
    entry.count = 0
  })
  Object.keys(providerManager.providers).forEach((documentName) => {
    providerManager.destroy(documentName)
  })
})

test('a page whose first render is thrown away by a suspending sibling releases its provider on unmount', async () => {
  let resolveSiblingData = () => {}
  let isSiblingDataReady = false
  const siblingData = new Promise<void>((resolve) => {
    resolveSiblingData = () => {
      isSiblingDataReady = true
      resolve()
    }
  })
  const SuspendingSibling = () => {
    if (!isSiblingDataReady) throw siblingData
    return null
  }
  const PageProviderUser = () => {
    usePageProvider('page:1')
    return <main>Page</main>
  }
  const SuspendingLayout = () => (
    <Suspense fallback={null}>
      <Outlet />
      <SuspendingSibling />
    </Suspense>
  )
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const router = createTestRouter({
    initialEntry: '/',
    rootComponent: SuspendingLayout,
    routes: {'/': <PageProviderUser />}
  })
  root.render(<RouterProvider router={router} />)
  await tick()
  resolveSiblingData()
  await waitUntil(() => container.textContent === 'Page' && getCount('page:1') > 0)
  expect(getCount('page:1')).toBe(1)
  root.unmount()
  expect(getCount('page:1')).toBe(0)
})

test('a doc its route synced before the page rendered shows the editor on the first render', async () => {
  const provider = providerManager.get('page:2')
  ;(provider as unknown as {synced: boolean}).synced = true
  const syncedByRender: boolean[] = []
  const PageProviderUser = () => {
    const {synced} = usePageProvider('page:2')
    syncedByRender.push(synced)
    return <main>Page</main>
  }
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const router = createTestRouter({initialEntry: '/', routes: {'/': <PageProviderUser />}})
  root.render(<RouterProvider router={router} />)
  await waitUntil(() => container.textContent === 'Page')
  await tick()
  expect(syncedByRender).toEqual([true])
  root.unmount()
})

test('withDoc runs once and releases its provider even when the doc syncs again after a reconnect', async () => {
  const callback = jest.fn()
  providerManager.withDoc('page:2', callback)
  getProvider('page:2').synced = true
  await tick()
  getProvider('page:2').synced = false
  getProvider('page:2').synced = true
  await tick()
  expect(callback).toHaveBeenCalledTimes(1)
  expect(getCount('page:2')).toBe(0)
})

test('withDoc releases its provider when the doc is denied', async () => {
  const callback = jest.fn()
  providerManager.withDoc('page:3', callback)
  getProvider('page:3').permissionDeniedHandler('Unauthorized')
  await tick()
  expect(callback).not.toHaveBeenCalled()
  expect(getCount('page:3')).toBe(0)
})

const renderPageStatus = (pageId: string) => {
  const PageStatus = () => {
    const {synced, isDenied} = usePageProvider(pageId)
    return <main>{isDenied ? 'denied' : synced ? 'ready' : 'loading'}</main>
  }
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const router = createTestRouter({initialEntry: '/', routes: {'/': <PageStatus />}})
  root.render(<RouterProvider router={router} />)
  return {container, root}
}

test('a denied editor waits for a fresh sync after access returns', async () => {
  const {container, root} = renderPageStatus('page:4')
  await waitUntil(() => getCount('page:4') > 0)
  const provider = getProvider('page:4')
  provider.synced = true
  await waitUntil(() => container.textContent === 'ready')
  expect(container.textContent).toBe('ready')
  provider.onClose()
  provider.permissionDeniedHandler('Unauthorized')
  await waitUntil(() => container.textContent === 'denied')
  expect(container.textContent).toBe('denied')
  providerManager.reauthenticate('page:4')
  provider.authenticatedHandler('readonly')
  await tick()
  expect(container.textContent).toBe('denied')
  provider.synced = true
  await waitUntil(() => container.textContent === 'ready')
  expect(container.textContent).toBe('ready')
  root.unmount()
})

test('a page denied before it rendered asks once more and shows the denial', async () => {
  const provider = providerManager.get('page:5')
  provider.permissionDeniedHandler('Unauthorized')
  expect(provider.isAttached).toBe(false)
  const {container, root} = renderPageStatus('page:5')
  await waitUntil(() => provider.isAttached)
  expect(provider.isAttached).toBe(true)
  expect(container.textContent).toBe('loading')
  provider.permissionDeniedHandler('Unauthorized')
  await waitUntil(() => container.textContent === 'denied')
  expect(container.textContent).toBe('denied')
  root.unmount()
})

const rewriteSlugFrom = async (url: string) => {
  happyWindow.happyDOM.setURL(`https://parabol.test${url}`)
  Object.assign(globalThis, {location: happyWindow.location})
  let routerLocation = {pathname: '', search: {}, hash: ''}
  const LocationProbe = () => {
    routerLocation = useLocation()
    return null
  }
  const PageProviderUser = () => {
    usePageProvider('page:7')
    return null
  }
  const ProbedLayout = () => (
    <>
      <LocationProbe />
      <Outlet />
    </>
  )
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const router = createTestRouter({
    initialEntry: url,
    rootComponent: ProbedLayout,
    routes: {'/pages/$pageSlug': <PageProviderUser />}
  })
  root.render(<RouterProvider router={router} />)
  await waitUntil(() => !!providerManager.providers['page:7'])
  const {provider} = providerManager.providers['page:7']!
  const heading = new Y.XmlElement('heading')
  const headingText = new Y.XmlText()
  heading.insert(0, [headingText])
  provider.document.getXmlFragment('default').insert(0, [heading])
  headingText.insert(0, 'Roadmap')
  await waitUntil(() => routerLocation.pathname !== '/pages/7')
  root.unmount()
  return routerLocation
}

test('the slug rewrite keeps ?share and the hash', async () => {
  const result = await rewriteSlugFrom('/pages/7?share#top')
  expect(result.pathname).toBe('/pages/roadmap-7')
  expect(result.search).toEqual({share: ''})
  expect(result.hash).toBe('top')
})

test('the slug rewrite drops ?export but keeps ?share', async () => {
  const result = await rewriteSlugFrom('/pages/7?export=confluence&share')
  expect(result.pathname).toBe('/pages/roadmap-7')
  expect(result.search).toEqual({share: ''})
})

test('the slug rewrite leaves an empty search when only ?export was present', async () => {
  const result = await rewriteSlugFrom('/pages/7?export=confluence')
  expect(result.pathname).toBe('/pages/roadmap-7')
  expect(result.search).toEqual({})
})
