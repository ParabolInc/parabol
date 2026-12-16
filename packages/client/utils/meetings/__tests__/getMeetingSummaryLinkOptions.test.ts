import getMeetingSummaryLinkOptions from '../getMeetingSummaryLinkOptions'

test('links to the summary Page when the meeting has one', () => {
  expect(getMeetingSummaryLinkOptions('meeting1', 'page:1234')).toEqual({
    to: '/pages/$pageSlug',
    params: {pageSlug: '1234'}
  })
})

test('links to the new summary when the meeting has no summary Page', () => {
  expect(getMeetingSummaryLinkOptions('meeting1', null)).toEqual({
    to: '/new-summary/$meetingId',
    params: {meetingId: 'meeting1'}
  })
  expect(getMeetingSummaryLinkOptions('meeting1', undefined)).toEqual({
    to: '/new-summary/$meetingId',
    params: {meetingId: 'meeting1'}
  })
})
