import ms from 'ms'
import type {PageRoleEnum} from '../../../__generated__/PageAccessRequestedContent_notification.graphql'
import PAGE_ACCESS_REQUEST_DAYS from '../../../shared/pageAccessRequestDays'
import getPageAccessRequestState from '../getPageAccessRequestState'

type RequestNotification = Parameters<typeof getPageAccessRequestState>[0]
type RequestAccess = RequestNotification['page']['access']

const now = new Date('2026-12-04T12:00:00').getTime()
const fiveHoursAgo = '2026-12-04T07:00:00'
const daysAgo = (days: number, extraMs = 0) =>
  new Date(now - days * ms('1d') - extraMs).toISOString()

const rileyRequest = {
  reason: 'I’m drafting the Q4 budget',
  user: {id: 'user:riley', email: 'riley@acme.co'}
}
const samRequest = {reason: null, user: {id: 'user:sam', email: 'sam@acme.co'}}

interface RequestOverrides {
  viewer?: PageRoleEnum | null
  deletedAt?: string | null
  createdAt?: string
  pendingRequests?: RequestAccess['pendingRequests']
  users?: RequestAccess['users']
}

const makeRequestNotification = ({
  viewer = 'owner',
  deletedAt = null,
  createdAt = fiveHoursAgo,
  pendingRequests = [],
  users = []
}: RequestOverrides = {}): RequestNotification => ({
  email: 'riley@acme.co',
  createdAt,
  page: {deletedAt, access: {viewer, pendingRequests, users}}
})

test.each([
  [rileyRequest, 'I’m drafting the Q4 budget'],
  [{user: rileyRequest.user, reason: null}, null]
])('an owner sees a pending request with its requester and note', (request, reason) => {
  const notification = makeRequestNotification({pendingRequests: [samRequest, request]})
  expect(getPageAccessRequestState(notification, now)).toEqual({
    kind: 'pending',
    requesterId: 'user:riley',
    reason
  })
})

test.each([
  ['owner', 'viewer', null, true],
  ['owner', 'commenter', null, true],
  ['editor', 'viewer', null, false],
  ['owner', 'viewer', fiveHoursAgo, false]
] as const)(
  'reads as granted once the requester has a role, shareable only by an owner outside the trash (viewer %s, role %s, trashed %p)',
  (viewer, role, deletedAt, canShare) => {
    const notification = makeRequestNotification({
      viewer,
      deletedAt,
      users: [{role, user: {email: 'riley@acme.co'}}]
    })
    expect(getPageAccessRequestState(notification, now)).toEqual({kind: 'granted', role, canShare})
  }
)

test('a requester who already holds a role reads as granted, even with a request left pending', () => {
  const notification = makeRequestNotification({
    pendingRequests: [rileyRequest],
    users: [{role: 'editor', user: {email: 'riley@acme.co'}}]
  })
  expect(getPageAccessRequestState(notification, now)).toEqual({
    kind: 'granted',
    role: 'editor',
    canShare: true
  })
})

test('reads as handled once the request is gone and no role was given', () => {
  expect(getPageAccessRequestState(makeRequestNotification(), now)).toEqual({
    kind: 'handled',
    canShare: true
  })
})

test('a request nobody answered within the window is not called handled', () => {
  const lastAnswerableNotification = makeRequestNotification({
    createdAt: daysAgo(PAGE_ACCESS_REQUEST_DAYS)
  })
  const expiredNotification = makeRequestNotification({
    createdAt: daysAgo(PAGE_ACCESS_REQUEST_DAYS, ms('1m'))
  })
  expect(getPageAccessRequestState(lastAnswerableNotification, now)).toEqual({
    kind: 'handled',
    canShare: true
  })
  expect(getPageAccessRequestState(expiredNotification, now)).toEqual({
    kind: 'unanswerable',
    canShare: true
  })
})

test.each(['editor', null] as const)(
  "a viewer who is no longer an owner can't answer (viewer %p)",
  (viewer) => {
    const notification = makeRequestNotification({viewer, pendingRequests: [rileyRequest]})
    expect(getPageAccessRequestState(notification, now)).toEqual({
      kind: 'unanswerable',
      canShare: false
    })
  }
)

test("a request on a Page in the trash can't be answered", () => {
  const notification = makeRequestNotification({
    deletedAt: fiveHoursAgo,
    pendingRequests: [rileyRequest]
  })
  expect(getPageAccessRequestState(notification, now)).toEqual({
    kind: 'unanswerable',
    canShare: false
  })
})

test("matches only the requester's own email", () => {
  const notification = makeRequestNotification({
    pendingRequests: [samRequest],
    users: [{role: 'editor', user: {email: 'sam@acme.co'}}]
  })
  expect(getPageAccessRequestState(notification, now)).toEqual({kind: 'handled', canShare: true})
})
