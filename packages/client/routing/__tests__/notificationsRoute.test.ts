import {isRedirect} from '@tanstack/react-router'
import notificationsRouteQuery from '../../__generated__/NotificationsRouteQuery.graphql'
import {getInboxReadAfter} from '../../modules/notifications/inboxQueryVariables'
import matchReportedRoute from '../../utils/matchReportedRoute'
import {notificationsRoute} from '../routes/dashboardRoutes'

jest.mock('../routes/privateRoutes', () => ({privateLayoutRoute: {}}))

type RouteFunction<RouteOption> = Extract<NonNullable<RouteOption>, (...args: never[]) => unknown>
type NotificationsRouteLoader = RouteFunction<typeof notificationsRoute.options.loader>
type NotificationsRouteLoaderDeps = RouteFunction<typeof notificationsRoute.options.loaderDeps>

const loadedQueryRef = {}
const now = new Date('2026-12-03T12:00:00')

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(now)
})

afterEach(() => {
  jest.useRealTimers()
})

const runLoader = (flagRead: unknown) => {
  const load = jest.fn(async () => loadedQueryRef)
  const fetchQuery = jest.fn(async () => flagRead)
  const {loader} = notificationsRoute.options
  if (typeof loader !== 'function') throw new Error('notificationsRoute has no loader')
  const loaderContext = {
    context: {atmosphere: {fetchQuery}, queryRefs: {load}}
  } as unknown as Parameters<NotificationsRouteLoader>[0]
  return {load, loaderResult: loader(loaderContext)}
}
const flagsOf = (...flags: boolean[]) => ({
  viewer: {
    organizations: flags.map((isNotificationsEnabled, idx) => ({
      id: `org${idx}`,
      isNotificationsEnabled
    }))
  }
})
const redirectOptionsOf = async (loaderResult: Promise<unknown>) => {
  const thrownValue = await loaderResult.then(
    () => null,
    (error: unknown) => error
  )
  if (!isRedirect(thrownValue)) throw new Error('expected a redirect')
  return thrownValue.options
}

test('the page starts its query, network-only, in its route loader', async () => {
  const {load, loaderResult} = runLoader(flagsOf(true))
  expect((await loaderResult).queryRef).toBe(loadedQueryRef)
  expect(load).toHaveBeenCalledTimes(1)
  expect(load).toHaveBeenCalledWith(
    notificationsRouteQuery,
    {first: 500, readAfter: getInboxReadAfter(now)},
    {fetchPolicy: 'network-only'}
  )
})

test('one flagged organization is enough', async () => {
  expect((await runLoader(flagsOf(false, true)).loaderResult).queryRef).toBe(loadedQueryRef)
})

test('without the Notifications flag the page sends people to /meetings', async () => {
  const redirectOptions = {to: '/meetings', replace: true}
  expect(await redirectOptionsOf(runLoader(flagsOf(false)).loaderResult)).toMatchObject(
    redirectOptions
  )
  expect(await redirectOptionsOf(runLoader(flagsOf()).loaderResult)).toMatchObject(redirectOptions)
})

test('a flag read that fails sends people to /meetings', async () => {
  const failedFlagRead = new Error('offline')
  expect(await redirectOptionsOf(runLoader(failedFlagRead).loaderResult)).toMatchObject({
    to: '/meetings',
    replace: true
  })
})

const loaderDepsOf = (search: Record<string, unknown>) => {
  const {loaderDeps} = notificationsRoute.options
  if (typeof loaderDeps !== 'function') throw new Error('notificationsRoute has no loaderDeps')
  return loaderDeps({search} as unknown as Parameters<NotificationsRouteLoaderDeps>[0])
}

test("moving the selection doesn't reload the list", () => {
  expect(loaderDepsOf({notification: 'n1'})).toEqual(loaderDepsOf({}))
  expect(notificationsRoute.options.staleTime).toBe(Number.POSITIVE_INFINITY)
})

test("searching or filtering doesn't reload the list", () => {
  expect(loaderDepsOf({q: 'ana', about: 'team', teamId: 't1', notification: 'n1'})).toEqual(
    loaderDepsOf({})
  )
})

test('navigation to the page is reported under its own route', () => {
  expect(matchReportedRoute('/notifications').route).toBe('/notifications')
  expect(matchReportedRoute('/meetings').route).toBe('/meetings')
})
