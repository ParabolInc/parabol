import ms from 'ms'
import type {PageRoleEnum} from '../../__generated__/useUpdatePageAccessMutation.graphql'
import PAGE_ACCESS_REQUEST_DAYS from '../../shared/pageAccessRequestDays'

export type PageAccessRequestState =
  | {kind: 'pending'; requesterId: string; reason: string | null}
  | {kind: 'granted'; role: PageRoleEnum; canShare: boolean}
  | {kind: 'handled'; canShare: true}
  | {kind: 'unanswerable'; canShare: boolean}

interface PageAccessRequestNotification {
  email: string
  createdAt: string
  page: {
    deletedAt: string | null | undefined
    access: {
      viewer: PageRoleEnum | null | undefined
      pendingRequests: ReadonlyArray<{reason?: string | null; user: {id: string; email: string}}>
      users: ReadonlyArray<{role: PageRoleEnum; user: {email: string}}>
    }
  }
}

const getPageAccessRequestState = (
  notification: PageAccessRequestNotification,
  now: number
): PageAccessRequestState => {
  const {email, createdAt, page} = notification
  const {viewer, pendingRequests, users} = page.access
  const canShare = viewer === 'owner' && !page.deletedAt
  const grantedUser = users.find(({user}) => user.email === email)
  if (grantedUser) return {kind: 'granted', role: grantedUser.role, canShare}
  const pendingRequest = canShare
    ? pendingRequests.find(({user}) => user.email === email)
    : undefined
  if (pendingRequest) {
    return {
      kind: 'pending',
      requesterId: pendingRequest.user.id,
      reason: pendingRequest.reason ?? null
    }
  }
  const requestAge = now - new Date(createdAt).getTime()
  if (canShare && requestAge <= PAGE_ACCESS_REQUEST_DAYS * ms('1d')) {
    return {kind: 'handled', canShare}
  }
  return {kind: 'unanswerable', canShare}
}

export default getPageAccessRequestState
