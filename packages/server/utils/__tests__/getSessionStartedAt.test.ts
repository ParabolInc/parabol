import ms from 'ms'
import AuthToken from '../../database/types/AuthToken'
import {getFreshTokenIfNeeded} from '../../getFreshTokenIfNeeded'

const SESSION_START = new Date('2026-12-04T12:00:00.250Z')

beforeEach(() => jest.useFakeTimers().setSystemTime(SESSION_START))
afterEach(() => jest.useRealTimers())

test('a new token starts its session to the millisecond', () => {
  const sessionToken = new AuthToken({sub: 'user:a', tms: ['team:a']})
  expect(sessionToken.auth_time).toBe(SESSION_START.getTime() / 1000)
  expect(sessionToken.iat).toBe(Math.floor(SESSION_START.getTime() / 1000))
})

test('renewing a token keeps when its session started', () => {
  const sessionToken = new AuthToken({sub: 'user:a', tms: ['team:a']})
  jest.advanceTimersByTime(ms('16d'))
  const renewedToken = getFreshTokenIfNeeded(sessionToken, sessionToken.tms)
  expect(renewedToken?.iat).toBeGreaterThan(sessionToken.iat)
  expect(renewedToken?.auth_time).toBe(sessionToken.auth_time)
})

test('renewing a token from before sessions had a start dates the session from when that token was issued', () => {
  const sessionToken = new AuthToken({sub: 'user:a', tms: ['team:a']})
  const tokenWithoutStart = {...sessionToken, auth_time: undefined}
  jest.advanceTimersByTime(ms('1h'))
  expect(getFreshTokenIfNeeded(tokenWithoutStart, ['team:a', 'team:b'])?.auth_time).toBe(
    sessionToken.iat
  )
})
