import reportsHomeQuery from '../../__generated__/ReportsHomeQuery.graphql'
import reportsRedirectQuery from '../../__generated__/ReportsRedirectQuery.graphql'
import {getStoredReportsOrgId} from '../../utils/reportsOrgPreference'
import {reportsHomeRoute, reportsRoute} from '../routes/dashboardRoutes'

jest.mock('../routes/privateRoutes', () => ({privateLayoutRoute: {}}))
jest.mock('../../utils/reportsOrgPreference', () => ({getStoredReportsOrgId: jest.fn()}))

const rememberOrg = (orgId: string | null) =>
  jest.mocked(getStoredReportsOrgId).mockReturnValue(orgId)

type RouteFunction<RouteOption> = Extract<NonNullable<RouteOption>, (...args: never[]) => unknown>
type ReportsRouteLoader = RouteFunction<typeof reportsRoute.options.loader>
type ReportsHomeRouteLoader = RouteFunction<typeof reportsHomeRoute.options.loader>

const loadedQueryRef = {}
const location = {searchStr: '?period=30d'}

const makeQueryRefs = () => ({
  load: jest.fn(async () => loadedQueryRef),
  start: jest.fn(() => loadedQueryRef)
})

const runRedirectLoader = async () => {
  const queryRefs = makeQueryRefs()
  const {loader} = reportsRoute.options
  if (typeof loader !== 'function') throw new Error('reportsRoute has no loader')
  const loaderContext = {
    context: {queryRefs},
    location
  } as unknown as Parameters<ReportsRouteLoader>[0]
  return {queryRefs, loaderResult: await loader(loaderContext)}
}

const runHomeLoader = async (orgId: string) => {
  const queryRefs = makeQueryRefs()
  const {loader} = reportsHomeRoute.options
  if (typeof loader !== 'function') throw new Error('reportsHomeRoute has no loader')
  const loaderContext = {
    context: {queryRefs},
    params: {orgId},
    location
  } as unknown as Parameters<ReportsHomeRouteLoader>[0]
  await loader(loaderContext)
  return queryRefs
}

test('with an org remembered, its reports start loading while the redirect looks the org up', async () => {
  rememberOrg('org1')
  const {queryRefs, loaderResult} = await runRedirectLoader()
  expect(loaderResult.queryRef).toBe(loadedQueryRef)
  expect(queryRefs.load).toHaveBeenCalledWith(reportsRedirectQuery, {})
  expect(queryRefs.start).toHaveBeenCalledTimes(1)
  const [startedQuery, startedVariables] = queryRefs.start.mock.calls[0] as unknown[]
  expect(startedQuery).toBe(reportsHomeQuery)
  expect(startedVariables).toMatchObject({orgId: 'org1', pagePeriod: {preset: 'LAST_30_DAYS'}})

  const homeQueryRefs = await runHomeLoader('org1')
  expect(homeQueryRefs.load).toHaveBeenCalledWith(reportsHomeQuery, startedVariables)
})

test('with no org remembered, only the redirect loads', async () => {
  rememberOrg(null)
  const {queryRefs} = await runRedirectLoader()
  expect(queryRefs.load).toHaveBeenCalledWith(reportsRedirectQuery, {})
  expect(queryRefs.start).not.toHaveBeenCalled()
})
