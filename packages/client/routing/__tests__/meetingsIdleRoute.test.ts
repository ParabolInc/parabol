import {isRedirect} from '@tanstack/react-router'
import idleMeetingsRouteQuery from '../../__generated__/IdleMeetingsRouteQuery.graphql'
import matchReportedRoute from '../../utils/matchReportedRoute'
import {meetingsIdleRoute} from '../routes/dashboardRoutes'

jest.mock('../routes/privateRoutes', () => ({privateLayoutRoute: {}}))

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

test('without the Activities flag the review sends people to /meetings with the team filter', async () => {
  const redirectOptions = {to: '/meetings', search: true, replace: true}
  expect(await redirectOptionsOf(runLoader(flagsOf(false)).loaderResult)).toMatchObject(
    redirectOptions
  )
  expect(await redirectOptionsOf(runLoader(flagsOf()).loaderResult)).toMatchObject(redirectOptions)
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
