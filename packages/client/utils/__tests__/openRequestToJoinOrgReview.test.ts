import openRequestToJoinOrgReview from '../openRequestToJoinOrgReview'

test('opens the review as a mask over the current page', () => {
  const navigate = jest.fn()
  openRequestToJoinOrgReview(navigate as never, 'request1')
  expect(navigate).toHaveBeenCalledWith({
    to: '.',
    params: true,
    search: true,
    hash: true,
    state: {orgJoinRequestId: 'request1'},
    mask: {to: '/organization-join-request/$requestId', params: {requestId: 'request1'}}
  })
})
