import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  isRedirect
} from '@tanstack/react-router'
import idleMeetingsRouteQuery from '../../__generated__/IdleMeetingsRouteQuery.graphql'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import matchReportedRoute from '../../utils/matchReportedRoute'
import {meetingsIdleRoute} from '../routes/dashboardRoutes'
import {parseSearch, stringifySearch} from '../searchParams'

jest.mock('../routes/privateRoutes', () => ({privateLayoutRoute: {}}))

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

type IdleRouteLoader = Extract<
  NonNullable<typeof meetingsIdleRoute.options.loader>,
  (...args: never[]) => unknown
>

const idleQueryRef = {}
const runLoader = (flagRead: unknown) => {
  const load = jest.fn(async () => idleQueryRef)
  const fetchQuery = jest.fn(async () => flagRead)
  const {loader} = meetingsIdleRoute.options
  if (typeof loader !== 'function') throw new Error('meetingsIdleRoute has no loader')
  const loaderContext = {
    context: {atmosphere: {fetchQuery}, queryRefs: {load}}
  } as unknown as Parameters<IdleRouteLoader>[0]
  return {load, loaderResult: loader(loaderContext)}
}
const flagsOf = (...flags: boolean[]) => ({
  viewer: {
    organizations: flags.map((isActivitiesEnabled, idx) => ({id: `org${idx}`, isActivitiesEnabled}))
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

test('the review starts its own query, network-only, in its route loader', async () => {
  const {load, loaderResult} = runLoader(flagsOf(true))
  expect((await loaderResult).queryRef).toBe(idleQueryRef)
  expect(load).toHaveBeenCalledTimes(1)
  expect(load).toHaveBeenCalledWith(idleMeetingsRouteQuery, {}, {fetchPolicy: 'network-only'})
})

test('one flagged organization is enough', async () => {
  expect((await runLoader(flagsOf(false, true)).loaderResult).queryRef).toBe(idleQueryRef)
})

test('without the Activities flag the review sends people to /meetings', async () => {
  const redirectOptions = {to: '/meetings', replace: true}
  expect(await redirectOptionsOf(runLoader(flagsOf(false)).loaderResult)).toMatchObject(
    redirectOptions
  )
  expect(await redirectOptionsOf(runLoader(flagsOf()).loaderResult)).toMatchObject(redirectOptions)
})

test('without the Activities flag the redirect to /meetings keeps the team filter', async () => {
  const rootRoute = createRootRoute()
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({getParentRoute: () => rootRoute, path: 'meetings'}),
      createRoute({
        getParentRoute: () => rootRoute,
        path: 'meetings/idle',
        loader: () => runLoader(flagsOf(false)).loaderResult
      })
    ]),
    history: createMemoryHistory({initialEntries: ['/meetings/idle?teamIds=teamA']}),
    parseSearch,
    stringifySearch
  })
  await router.load()
  expect(router.state.location.href).toBe('/meetings?teamIds=teamA')
})

test('a flag read that fails sends people to /meetings', async () => {
  const failedFlagRead = new Error('offline')
  expect(await redirectOptionsOf(runLoader(failedFlagRead).loaderResult)).toMatchObject({
    to: '/meetings'
  })
})

test('navigation to the review is reported under its own route', () => {
  expect(matchReportedRoute('/meetings/idle').route).toBe('/meetings/idle')
  expect(matchReportedRoute('/meetings').route).toBe('/meetings')
})
