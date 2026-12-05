import type {getNotificationFacets_notification$key} from '../../../__generated__/getNotificationFacets_notification.graphql'
import getNotificationFacets from '../getNotificationFacets'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('relay-runtime', () => ({
  ...jest.requireActual('relay-runtime'),
  readInlineData: (_fragment: unknown, ref: unknown) => ref
}))

const toNotificationRef = (notification: object) =>
  notification as getNotificationFacets_notification$key

test.each([
  'NotificationMeetingStageTimeLimitEnd',
  'NotifyTeamHealthResponseDue',
  'NotifyDiscussionMentioned',
  'NotifyResponseMentioned',
  'NotifyResponseReplied'
])('%s names the team its meeting belongs to', (typename) => {
  const notificationRef = toNotificationRef({__typename: typename, meeting: {team: {id: 'team1'}}})
  expect(getNotificationFacets(notificationRef)).toEqual({meetingTeamId: 'team1'})
})

test('a team notice has no meeting team', () => {
  const notificationRef = toNotificationRef({__typename: 'NotifyKickedOut'})
  expect(getNotificationFacets(notificationRef)).toEqual({meetingTeamId: null})
})

test('a type the reader doesn’t know has no meeting team', () => {
  const notificationRef = toNotificationRef({__typename: '%other'})
  expect(getNotificationFacets(notificationRef)).toEqual({meetingTeamId: null})
})
