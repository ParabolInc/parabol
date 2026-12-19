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
