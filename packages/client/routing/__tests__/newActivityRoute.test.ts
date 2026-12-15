import {isRedirect} from '@tanstack/react-router'
import newActivityRouteQuery from '../../__generated__/NewActivityRouteQuery.graphql'
import matchReportedRoute from '../../utils/matchReportedRoute'
import {newActivityPageRoute} from '../routes/privateRoutes'

jest.mock('../routes/rootRoute', () => ({rootRoute: {}}))

type RouteFunction<RouteOption> = Extract<NonNullable<RouteOption>, (...args: never[]) => unknown>
type NewActivityRouteLoader = RouteFunction<typeof newActivityPageRoute.options.loader>

const loadedQueryRef = {}

const runLoader = (flagRead: unknown) => {
  const load = jest.fn(async () => loadedQueryRef)
  const fetchQuery = jest.fn(async () => flagRead)
  const {loader} = newActivityPageRoute.options
  if (typeof loader !== 'function') throw new Error('newActivityPageRoute has no loader')
  const loaderContext = {
    context: {atmosphere: {fetchQuery}, queryRefs: {load}}
  } as unknown as Parameters<NewActivityRouteLoader>[0]
  return {load, loaderResult: loader(loaderContext)}
}
const flagsOf = (...flags: boolean[]) => ({
  viewer: {
    organizations: flags.map((isNewActivityEnabled, idx) => ({
      id: `org${idx}`,
      isNewActivityEnabled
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

test('the page starts its query in its route loader', async () => {
  const {load, loaderResult} = runLoader(flagsOf(true))
  expect((await loaderResult).queryRef).toBe(loadedQueryRef)
  expect(load).toHaveBeenCalledTimes(1)
  expect(load).toHaveBeenCalledWith(newActivityRouteQuery, {})
})

test('one flagged organization is enough', async () => {
  expect((await runLoader(flagsOf(false, true)).loaderResult).queryRef).toBe(loadedQueryRef)
})

test('without the newActivity flag the page sends people to the activity library', async () => {
  const redirectOptions = {to: '/activity-library', replace: true}
  expect(await redirectOptionsOf(runLoader(flagsOf(false)).loaderResult)).toMatchObject(
    redirectOptions
  )
  expect(await redirectOptionsOf(runLoader(flagsOf()).loaderResult)).toMatchObject(redirectOptions)
})

test('a flag read that fails sends people to the activity library', async () => {
  expect(await redirectOptionsOf(runLoader(new Error('offline')).loaderResult)).toMatchObject({
    to: '/activity-library',
    replace: true
  })
})

test('navigation to the page is reported under its own route', () => {
  expect(matchReportedRoute('/new-activity').route).toBe('/new-activity')
  expect(matchReportedRoute('/activity-library').route).toBe('/activity-library/*')
})
