import meetingsDashRouteQuery from '../../__generated__/MeetingsDashRouteQuery.graphql'
import {meetingsRoute} from '../routes/dashboardRoutes'

jest.mock('../routes/privateRoutes', () => ({privateLayoutRoute: {}}))

type MeetingsRouteLoader = Extract<
  NonNullable<typeof meetingsRoute.options.loader>,
  (...args: never[]) => unknown
>

test('the Meetings page starts its own query, with no variables, in its route loader', async () => {
  const meetingsQueryRef = {}
  const load = jest.fn(async () => meetingsQueryRef)
  const {loader} = meetingsRoute.options
  if (typeof loader !== 'function') throw new Error('meetingsRoute has no loader')
  const loaderContext = {
    context: {queryRefs: {load}}
  } as unknown as Parameters<MeetingsRouteLoader>[0]
  const loaderData = await loader(loaderContext)
  expect(load).toHaveBeenCalledTimes(1)
  expect(load).toHaveBeenCalledWith(meetingsDashRouteQuery, {})
  expect(loaderData.queryRef).toBe(meetingsQueryRef)
})
