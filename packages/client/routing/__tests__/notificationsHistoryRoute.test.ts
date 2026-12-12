import {isRedirect} from '@tanstack/react-router'
import historyRouteQuery from '../../__generated__/HistoryRouteQuery.graphql'
import matchReportedRoute from '../../utils/matchReportedRoute'
import {notificationsHistoryRoute} from '../routes/dashboardRoutes'

jest.mock('../routes/privateRoutes', () => ({privateLayoutRoute: {}}))

type RouteFunction<RouteOption> = Extract<NonNullable<RouteOption>, (...args: never[]) => unknown>
type HistoryRouteLoader = RouteFunction<typeof notificationsHistoryRoute.options.loader>
type HistoryRouteLoaderDeps = RouteFunction<typeof notificationsHistoryRoute.options.loaderDeps>

const loadedQueryRef = {}

const NO_SHOW_VARIABLES = {meetingTypes: null, includeNotifications: null}

const runLoader = (flagRead: unknown, deps: unknown = {scope: null, ...NO_SHOW_VARIABLES}) => {
  const load = jest.fn(async () => loadedQueryRef)
  const fetchQuery = jest.fn(async () => flagRead)
  const {loader} = notificationsHistoryRoute.options
  if (typeof loader !== 'function') throw new Error('notificationsHistoryRoute has no loader')
  const loaderContext = {
    context: {atmosphere: {fetchQuery}, queryRefs: {load}},
    deps
  } as unknown as Parameters<HistoryRouteLoader>[0]
  return {load, fetchQuery, loaderResult: loader(loaderContext)}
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

test('starts its query in its route loader', async () => {
  const {load, fetchQuery, loaderResult} = runLoader(flagsOf(true))
  expect((await loaderResult).queryRef).toBe(loadedQueryRef)
  expect(load).toHaveBeenCalledTimes(1)
  expect(load).toHaveBeenCalledWith(
    historyRouteQuery,
    {first: 50, scope: null, pageSearch: null, ...NO_SHOW_VARIABLES},
    {fetchPolicy: 'network-only'}
  )
  expect(fetchQuery).toHaveBeenCalledWith(historyRouteQuery, {
    first: 50,
    scope: null,
    pageSearch: null,
    ...NO_SHOW_VARIABLES
  })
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
  const {loaderDeps} = notificationsHistoryRoute.options
  if (typeof loaderDeps !== 'function') {
    throw new Error('notificationsHistoryRoute has no loaderDeps')
  }
  return loaderDeps({search} as unknown as Parameters<HistoryRouteLoaderDeps>[0])
}

test("moving the selection doesn't reload the list", () => {
  const unscopedDeps = loaderDepsOf({})
  expect(loaderDepsOf({notification: 'n1'})).toEqual(unscopedDeps)
  expect(loaderDepsOf({meeting: 'e1'})).toEqual(unscopedDeps)
  expect(notificationsHistoryRoute.options.staleTime).toBe(Number.POSITIVE_INFINITY)
  expect(notificationsHistoryRoute.options.pendingMs).toBe(Number.POSITIVE_INFINITY)
})

test("picking a kind with no id doesn't reload", () => {
  expect(loaderDepsOf({about: 'team'})).toEqual(loaderDepsOf({}))
  expect(loaderDepsOf({about: 'page', notification: 'n1'})).toEqual(loaderDepsOf({}))
})

test('a picked team reloads with that team only', () => {
  expect(loaderDepsOf({about: 'team', teamId: 't1', orgId: 'o1'})).toEqual({
    scope: {teamIds: ['t1']},
    ...NO_SHOW_VARIABLES
  })
  expect(loaderDepsOf({about: 'organization', orgId: 'o1'})).toEqual({
    scope: {orgIds: ['o1']},
    ...NO_SHOW_VARIABLES
  })
  expect(loaderDepsOf({about: 'page', pageId: 'p1'})).toEqual({
    scope: {pageIds: ['p1']},
    ...NO_SHOW_VARIABLES
  })
  expect(loaderDepsOf({about: 'team'})).toEqual({scope: null, ...NO_SHOW_VARIABLES})
  const {load} = runLoader(flagsOf(true), loaderDepsOf({about: 'team', teamId: 't1'}))
  expect(load).toHaveBeenCalledWith(
    historyRouteQuery,
    {first: 50, scope: {teamIds: ['t1']}, pageSearch: null, ...NO_SHOW_VARIABLES},
    {fetchPolicy: 'network-only'}
  )
})

test('the loader passes meetingTypes and includeNotifications from the URL', async () => {
  const deps = loaderDepsOf({about: 'team', teamId: 't1', show: 'poker,notifications'})
  const {load, fetchQuery, loaderResult} = runLoader(flagsOf(true), deps)
  await loaderResult
  const variables = {
    first: 50,
    scope: {teamIds: ['t1']},
    pageSearch: null,
    meetingTypes: ['poker'],
    includeNotifications: true
  }
  expect(load).toHaveBeenCalledWith(historyRouteQuery, variables, {fetchPolicy: 'network-only'})
  expect(fetchQuery).toHaveBeenCalledWith(historyRouteQuery, variables)
})

test('a changed show reloads the list, and a selection or the default does not', () => {
  const team = {about: 'team', teamId: 't1'}
  expect(loaderDepsOf({...team, show: 'poker'})).not.toEqual(loaderDepsOf(team))
  expect(loaderDepsOf({...team, show: 'poker'})).not.toEqual(
    loaderDepsOf({...team, show: 'action'})
  )
  expect(loaderDepsOf({...team, show: 'poker,notifications'})).not.toEqual(
    loaderDepsOf({...team, show: 'poker'})
  )
  expect(loaderDepsOf({...team, show: 'poker', meeting: 'e1', notification: 'n1'})).toEqual(
    loaderDepsOf({...team, show: 'poker'})
  )
  expect(loaderDepsOf({...team, show: 'poker,action'})).toEqual(
    loaderDepsOf({...team, show: 'action,poker'})
  )
  expect(loaderDepsOf({...team, show: 'bogus'})).toEqual(loaderDepsOf(team))
  expect(loaderDepsOf({...team, show: 'notifications,notifications'})).toEqual(
    loaderDepsOf({...team, show: 'notifications'})
  )
})

test('reported under its own route', () => {
  expect(matchReportedRoute('/notifications/history').route).toBe('/notifications/history')
  expect(matchReportedRoute('/notifications').route).toBe('/notifications')
})
