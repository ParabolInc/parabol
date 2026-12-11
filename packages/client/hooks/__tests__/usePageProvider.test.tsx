import {Outlet, RouterProvider, useLocation} from '@tanstack/react-router'
import {Window} from 'happy-dom'
import {Suspense} from 'react'
import {createRoot} from 'react-dom/client'
import * as Y from 'yjs'
import {createTestRouter, destroyTestRouters} from '../../routing/__tests__/testRouter'
import {providerManager} from '../../tiptap/providerManager'
import {usePageProvider} from '../usePageProvider'

jest.mock('@hocuspocus/provider', () => {
  type Listener = (payload?: unknown) => void
  class HocuspocusProvider {
    synced = false
    awareness = null
    document: unknown
    isAttached = false
    listeners: Record<string, Set<Listener>> = {}
    configuration = {websocketProvider: {configuration: {providerMap: new Map()}}}
    effectiveName: string
    onAuthenticationFailed: (payload: {reason: string}) => void
    constructor({
      name,
      document,
      onAuthenticationFailed
    }: {
      name: string
      document: unknown
      onAuthenticationFailed: (payload: {reason: string}) => void
    }) {
      this.effectiveName = name
      this.document = document
      this.onAuthenticationFailed = onAuthenticationFailed
    }
    failAuthentication(reason: string) {
      this.onAuthenticationFailed({reason})
      this.emit('authenticationFailed', {reason})
    }
    on(eventName: string, listener: Listener) {
      this.listeners[eventName] ??= new Set()
      this.listeners[eventName].add(listener)
    }
    off(eventName: string, listener: Listener) {
      this.listeners[eventName]?.delete(listener)
    }
    emit(eventName: string, payload?: unknown) {
      this.listeners[eventName]?.forEach((listener) => listener(payload))
    }
    attach() {
      this.isAttached = true
    }
    detach() {
      this.isAttached = false
    }
    destroy() {
      this.listeners = {}
    }
  }
  class HocuspocusProviderWebsocket {}
  return {HocuspocusProvider, HocuspocusProviderWebsocket}
})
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
const emitProviderEvent = (documentName: string, eventName: string, payload?: unknown) => {
  const {provider} = providerManager.providers[documentName]!
  ;(provider as unknown as {emit: (eventName: string, payload?: unknown) => void}).emit(
    eventName,
    payload
  )
}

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
  expect(syncedByRender[0]).toBe(true)
  root.unmount()
})

test('withDoc runs once and releases its provider even when the doc syncs again after a reconnect', async () => {
  const callback = jest.fn()
  providerManager.withDoc('page:2', callback)
  emitProviderEvent('page:2', 'synced')
  await tick()
  emitProviderEvent('page:2', 'synced')
  await tick()
  expect(callback).toHaveBeenCalledTimes(1)
  expect(getCount('page:2')).toBe(0)
})

test('withDoc releases its provider when the doc is denied', async () => {
  const callback = jest.fn()
  providerManager.withDoc('page:3', callback)
  emitProviderEvent('page:3', 'authenticationFailed', {reason: 'Unauthorized'})
  await tick()
  expect(callback).not.toHaveBeenCalled()
  expect(getCount('page:3')).toBe(0)
})

const renderDeniedProbe = async (documentName: string) => {
  const DeniedProbe = () => {
    const {isDenied} = usePageProvider(documentName)
    return <main>{isDenied ? 'denied' : 'open'}</main>
  }
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const router = createTestRouter({
    initialEntry: '/',
    rootComponent: Outlet,
    routes: {'/': <DeniedProbe />}
  })
  root.render(<RouterProvider router={router} />)
  await waitUntil(() => container.textContent === 'open' && getCount(documentName) > 0)
  return {container, root}
}
const failAuthentication = (documentName: string, reason: string) => {
  const {provider} = providerManager.providers[documentName]!
  ;(provider as unknown as {failAuthentication: (reason: string) => void}).failAuthentication(
    reason
  )
}

test('a page the server denies says so, and stops asking until it opens again', async () => {
  const {container, root} = await renderDeniedProbe('page:4')
  failAuthentication('page:4', 'Unauthorized')
  await waitUntil(() => container.textContent === 'denied')
  expect(container.textContent).toBe('denied')
  expect(providerManager.providers['page:4']!.provider.isAttached).toBe(false)
  root.unmount()
})

test('a denied page that is granted again opens', async () => {
  const {container, root} = await renderDeniedProbe('page:5')
  failAuthentication('page:5', 'Unauthorized')
  await waitUntil(() => container.textContent === 'denied')
  providerManager.reauthenticate('page:5')
  emitProviderEvent('page:5', 'authenticated', {scope: 'readonly'})
  await waitUntil(() => container.textContent === 'open')
  expect(container.textContent).toBe('open')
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
