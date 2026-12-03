import getContentGroup from '../getContentGroup'

test.each([['/notifications'], ['/notifications?notification=n1'], ['/me']])(
  '%s is reported as a Personal page',
  (pathname) => {
    expect(getContentGroup(pathname)).toBe('App | Personal')
  }
)

test('/meetings/idle is reported as a Meetings page', () => {
  expect(getContentGroup('/meetings/idle')).toBe('App | Meetings')
})
