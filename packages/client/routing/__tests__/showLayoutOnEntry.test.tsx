import {
  type AnyRouter,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider
} from '@tanstack/react-router'
import {Window} from 'happy-dom'
import {createRoot, type Root} from 'react-dom/client'
import showLayoutOnEntry from '../showLayoutOnEntry'

const happyWindow = new Window({url: 'https://parabol.test/'})
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const waitForText = async (container: Element, text: string, timeoutMs = 1000) => {
  const deadline = Date.now() + timeoutMs
  while (container.textContent !== text && Date.now() < deadline) await wait(10)
  expect(container.textContent).toBe(text)
}

const makeRouter = (initialEntry: string) => {
  const dashboardLoad = Promise.withResolvers<void>()
  const meetingsLoad = Promise.withResolvers<void>()
  const tasksLoad = Promise.withResolvers<void>()
  const rootRoute = createRootRoute({component: Outlet})
  const signInRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    pendingMs: 5,
    component: () => 'Sign in'
  })
  const privateRoute = createRoute({getParentRoute: () => rootRoute, id: 'private'})
  const meetingRoute = createRoute({
    getParentRoute: () => privateRoute,
    path: 'meeting',
    component: () => 'Meeting'
  })
  const dashboardRoute = createRoute({
    getParentRoute: () => privateRoute,
    id: 'dashboard',
    loader: () => dashboardLoad.promise,
    component: () => (
      <>
        Dashboard <Outlet />
      </>
    )
  })
  const meetingsRoute = createRoute({
    getParentRoute: () => dashboardRoute,
    path: 'meetings',
    loader: () => meetingsLoad.promise,
    pendingMs: Number.POSITIVE_INFINITY,
    component: () => 'Meetings'
  })
  const tasksRoute = createRoute({
    getParentRoute: () => dashboardRoute,
    path: 'tasks',
    loader: () => tasksLoad.promise,
    pendingMs: Number.POSITIVE_INFINITY,
    component: () => 'Tasks'
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      signInRoute,
      privateRoute.addChildren([
        meetingRoute,
        dashboardRoute.addChildren([meetingsRoute, tasksRoute])
      ])
    ]),
    history: createMemoryHistory({initialEntries: [initialEntry]}),
    // A layout with this wait would be shown as pending at once, and a page with this minimum would stay off screen
    defaultPendingMs: 0,
    defaultPendingMinMs: 60_000,
    defaultPendingComponent: () => null
  })
  showLayoutOnEntry(router, dashboardRoute)
  return {router, signInRoute, dashboardLoad, meetingsLoad, tasksLoad}
}

let mountedRoot: Root | undefined
const render = (router: AnyRouter) => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  mountedRoot = createRoot(container)
  mountedRoot.render(<RouterProvider router={router} />)
  return container
}

beforeAll(() => {
  Object.assign(globalThis, {
    window: happyWindow,
    document: happyWindow.document,
    self: happyWindow,
    scrollTo: () => {}
  })
})

afterEach(() => {
  mountedRoot?.unmount()
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

test('a first load shows the layout once it is ready, then the page as soon as it loads', async () => {
  const {router, dashboardLoad, meetingsLoad} = makeRouter('/meetings')
  const container = render(router)
  await wait(50)
  expect(container.textContent).toBe('')
  dashboardLoad.resolve()
  await waitForText(container, 'Dashboard ')
  meetingsLoad.resolve()
  await waitForText(container, 'Dashboard Meetings')
})

test('a page outside the layouts stays up until the layout is ready, then the layout shows at once', async () => {
  const {router, dashboardLoad, meetingsLoad} = makeRouter('/')
  const container = render(router)
  await waitForText(container, 'Sign in')
  router.history.push('/meetings')
  await wait(50)
  expect(container.textContent).toBe('Sign in')
  dashboardLoad.resolve()
  await waitForText(container, 'Dashboard ')
  meetingsLoad.resolve()
  await waitForText(container, 'Dashboard Meetings')
})

test('a page in a parent layout stays up until the page that holds it loads', async () => {
  const {router, dashboardLoad, meetingsLoad} = makeRouter('/meeting')
  const container = render(router)
  await waitForText(container, 'Meeting')
  router.history.push('/meetings')
  dashboardLoad.resolve()
  await wait(50)
  expect(container.textContent).toBe('Meeting')
  meetingsLoad.resolve()
  await waitForText(container, 'Dashboard Meetings')
})

test('a page in the layout stays up until the page that holds it loads', async () => {
  const {router, dashboardLoad, meetingsLoad, tasksLoad} = makeRouter('/meetings')
  const container = render(router)
  dashboardLoad.resolve()
  meetingsLoad.resolve()
  await waitForText(container, 'Dashboard Meetings')
  router.history.push('/tasks')
  await wait(50)
  expect(container.textContent).toBe('Dashboard Meetings')
  tasksLoad.resolve()
  await waitForText(container, 'Dashboard Tasks')
})

test('a route outside the layouts keeps its own wait', () => {
  expect(makeRouter('/').signInRoute.options.pendingMs).toBe(5)
})
