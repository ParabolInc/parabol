import getStandupResponseHref from '../getStandupResponseHref'

test('links to the response on the standup responses page', () => {
  expect(getStandupResponseHref('meeting1', 'response:7/a')).toBe(
    '/meet/meeting1/responses?responseId=response%3A7%2Fa'
  )
})
