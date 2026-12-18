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
  ['NotificationMeetingStageTimeLimitEnd', {}],
  ['NotifyMeetingAutoEnded', {}],
  ['NotifyMeetingEndingSoon', {}],
  ['NotifyTeamHealthResponseDue', {}],
  ['NotifyDiscussionMentioned', {author: null}],
  ['NotifyResponseMentioned', {response: {user: {preferredName: 'Lee Park'}}}],
  ['NotifyResponseReplied', {author: null}]
])('%s names the team its meeting belongs to', (typename, ownFields) => {
  const notificationRef = toNotificationRef({
    __typename: typename,
    ...ownFields,
    meeting: {name: 'Sprint 42 Retro', team: {id: 'team1', name: 'C Team'}}
  })
  expect(getNotificationFacets(notificationRef).meetingTeamId).toBe('team1')
})

const kickedOutOfPlatform = toNotificationRef({
  __typename: 'NotifyKickedOut',
  evictor: {id: 'user2', preferredName: 'Dana Lee'},
  organization: {id: 'org2', name: 'Globex'},
  team: {id: 'team2', name: 'Platform'}
})

test('a team notice has no meeting team', () => {
  expect(getNotificationFacets(kickedOutOfPlatform).meetingTeamId).toBeNull()
})

test('a type the reader doesn’t know has no meeting team, search text, scope or burst candidate', () => {
  const notificationRef = toNotificationRef({__typename: '%other'})
  expect(getNotificationFacets(notificationRef)).toEqual({
    meetingTeamId: null,
    searchText: '',
    scope: null,
    burstCandidate: null
  })
})
