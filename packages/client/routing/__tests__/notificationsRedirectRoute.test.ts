import '../../tiptap/extensions/__tests__/installHappyDom'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  type ParsedLocation
} from '@tanstack/react-router'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import {
  notificationsHistoryRedirectRoute,
  notificationsHistoryRoute,
  notificationsRedirectRoute,
  notificationsRoute
} from '../routes/dashboardRoutes'
import {parseSearch, stringifySearch} from '../searchParams'

jest.mock('../routes/privateRoutes', () => ({privateLayoutRoute: {}}))

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

type RouteFunction<RouteOption> = Extract<NonNullable<RouteOption>, (...args: never[]) => unknown>
type NotificationsRouteLoader = RouteFunction<typeof notificationsRoute.options.loader>
type NotificationsHistoryRouteLoader = RouteFunction<
  typeof notificationsHistoryRoute.options.loader
>

const getRoutePath = ({options}: {options: object}) => {
  if (!('path' in options) || typeof options.path !== 'string') throw new Error('route has no path')
  return options.path
}

const flagsOff = {viewer: {organizations: [{id: 'org1', isNotificationsEnabled: false}]}}

const getInboxLoader = () => {
  const {loader} = notificationsRoute.options
  if (typeof loader !== 'function') throw new Error('notificationsRoute has no loader')
  const loaderContext = {
    context: {atmosphere: {fetchQuery: async () => flagsOff}, queryRefs: {load: async () => ({})}}
  } as unknown as Parameters<NotificationsRouteLoader>[0]
  return () => loader(loaderContext)
}

const getHistoryLoader = () => {
  const {loader} = notificationsHistoryRoute.options
  if (typeof loader !== 'function') throw new Error('notificationsHistoryRoute has no loader')
  const loaderContext = {
    context: {atmosphere: {fetchQuery: async () => flagsOff}, queryRefs: {load: async () => ({})}},
    deps: {scope: null, meetingTypes: null, includeNotifications: null}
  } as unknown as Parameters<NotificationsHistoryRouteLoader>[0]
  return () => loader(loaderContext)
}

const followLink = async (initialEntry: string, isNotificationsEnabled = true) => {
  const rootRoute = createRootRoute()
  const makeRoute = (path: string, options: object = {}) =>
    createRoute({getParentRoute: () => rootRoute, path, ...options})
  const routeTree = rootRoute.addChildren([
    makeRoute(getRoutePath(notificationsRedirectRoute), {
      beforeLoad: notificationsRedirectRoute.options.beforeLoad
    }),
    makeRoute(getRoutePath(notificationsHistoryRedirectRoute), {
      beforeLoad: notificationsHistoryRedirectRoute.options.beforeLoad
    }),
    makeRoute(getRoutePath(notificationsRoute), {
      loader: isNotificationsEnabled ? undefined : getInboxLoader()
    }),
    makeRoute(getRoutePath(notificationsHistoryRoute), {
      loader: isNotificationsEnabled ? undefined : getHistoryLoader()
    }),
    makeRoute('meetings')
  ])
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({initialEntries: [initialEntry]}),
    parseSearch,
    stringifySearch
  })
  await router.load()
  return {router, location: router.state.location as ParsedLocation}
}

test('the Inbox lives at /inbox and its History at /inbox/history', () => {
  expect(getRoutePath(notificationsRoute)).toBe('inbox')
  expect(getRoutePath(notificationsHistoryRoute)).toBe('inbox/history')
})

test('the old Notifications links are redirect routes at the old paths', () => {
  expect(getRoutePath(notificationsRedirectRoute)).toBe('notifications')
  expect(getRoutePath(notificationsHistoryRedirectRoute)).toBe('notifications/history')
})

test.each([
  ['/notifications', '/inbox'],
  ['/notifications?about=team&teamId=t1', '/inbox?about=team&teamId=t1'],
  [
    '/notifications?q=maya&about=organization&orgId=o1&notification=n1',
    '/inbox?q=maya&about=organization&orgId=o1&notification=n1'
  ],
  ['/notifications?supportThread=new', '/inbox?supportThread=new'],
  ['/notifications/history', '/inbox/history'],
  ['/notifications/history?show=poker', '/inbox/history?show=poker'],
  [
    '/notifications/history?about=team&teamId=t1&show=poker&meeting=e1',
    '/inbox/history?about=team&teamId=t1&show=poker&meeting=e1'
  ]
])('%s redirects to %s with every search param kept', async (oldHref, newHref) => {
  const {router, location} = await followLink(oldHref)
  expect(location.href).toBe(newHref)
  expect(router.history.length).toBe(1)
})

test.each([
  ['/notifications?about=team&teamId=t1', '/meetings'],
  ['/notifications/history?show=poker', '/meetings']
])(
  '%s with the Notifications flag off still ends at %s, as the old route did',
  async (oldHref, destination) => {
    const {location} = await followLink(oldHref, false)
    expect(location.pathname).toBe(destination)
  }
)
