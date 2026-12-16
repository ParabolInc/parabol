import getContentGroup from '../getContentGroup'

test.each([
  ['/inbox'],
  ['/inbox?notification=n1'],
  ['/inbox/history'],
  ['/inbox/history?meeting=e1'],
  ['/me']
])('%s is reported as a Personal page', (pathname) => {
  expect(getContentGroup(pathname)).toBe('App | Personal')
})

test('/meetings/idle is reported as a Meetings page', () => {
  expect(getContentGroup('/meetings/idle')).toBe('App | Meetings')
})
