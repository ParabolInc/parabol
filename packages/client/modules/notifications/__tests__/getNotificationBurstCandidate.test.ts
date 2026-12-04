import type {getNotificationFacets_notification$data} from '../../../__generated__/getNotificationFacets_notification.graphql'
import getNotificationBurstCandidate from '../getNotificationBurstCandidate'

const toNotificationData = (notification: object) =>
  notification as getNotificationFacets_notification$data

const danaLee = {id: 'user2', preferredName: 'Dana Lee'}
const globex = {id: 'org2', name: 'Globex'}
const platform = {id: 'team2', name: 'Platform'}

test('names a removal’s evictor, organization and team', () => {
  const removal = toNotificationData({
    __typename: 'NotifyKickedOut',
    evictor: danaLee,
    organization: globex,
    team: platform
  })
  expect(getNotificationBurstCandidate(removal)).toEqual({
    evictorId: 'user2',
    organizationId: 'org2',
    organizationName: 'Globex',
    teamName: 'Platform'
  })
})

test.each([
  ['NotifyTeamArchived', {archivor: danaLee, team: platform}],
  ['NotifyTaskInvolves', {changeAuthor: {user: danaLee}, team: platform}],
  ['NotifyPaymentRejected', {organization: globex}],
  ['%other', {}]
])('%s is no burst candidate', (typename, ownFields) => {
  const notification = toNotificationData({__typename: typename, ...ownFields})
  expect(getNotificationBurstCandidate(notification)).toBeNull()
})
