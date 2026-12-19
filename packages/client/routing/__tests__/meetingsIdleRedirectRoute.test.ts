import {isRedirect} from '@tanstack/react-router'
import {meetingsIdleRedirectRoute} from '../routes/dashboardRoutes'

jest.mock('../routes/privateRoutes', () => ({privateLayoutRoute: {}}))

const redirectOptionsOfBeforeLoad = () => {
  const {beforeLoad} = meetingsIdleRedirectRoute.options
  if (typeof beforeLoad !== 'function')
    throw new Error('meetingsIdleRedirectRoute has no beforeLoad')
  const runBeforeLoad = beforeLoad as (options: unknown) => void
  try {
    runBeforeLoad({})
  } catch (thrownValue) {
    if (!isRedirect(thrownValue)) throw thrownValue
    return thrownValue.options
  }
  throw new Error('expected a redirect')
}

test('the retired idle review URL sends people to /meetings and keeps the team filter', () => {
  expect(redirectOptionsOfBeforeLoad()).toMatchObject({
    to: '/meetings',
    search: true,
    replace: true
  })
})
