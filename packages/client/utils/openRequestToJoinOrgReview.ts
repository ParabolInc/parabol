import type {NavigateFn} from '../types/relayMutations'

const openRequestToJoinOrgReview = (navigate: NavigateFn, requestId: string) => {
  navigate({
    to: '.',
    params: true,
    search: true,
    hash: true,
    state: {orgJoinRequestId: requestId},
    mask: {to: '/organization-join-request/$requestId', params: {requestId}}
  })
}

export default openRequestToJoinOrgReview
