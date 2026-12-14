import getTeamNotificationSummary from '../getTeamNotificationSummary'
import type {
  NotificationEventSetting,
  TeamNotificationPreference
} from '../notificationSettingsTypes'

const allTeamsEventSettings: NotificationEventSetting[] = [
  {event: 'meetingStart', ways: ['push', 'slack'], deliverableWays: ['push', 'slack']},
  {event: 'meetingEnd', ways: ['email', 'slack'], deliverableWays: ['email', 'push', 'slack']},
  {event: 'MENTIONED', ways: ['app'], deliverableWays: ['app', 'email', 'push', 'slack']}
]

const makeTeamPreference = (
  preference: Partial<TeamNotificationPreference>
): TeamNotificationPreference => ({
  team: {id: 'team1', name: 'Platform', orgId: 'org1'},
  isMuted: false,
  hasNoChannel: false,
  channels: [],
  events: null,
  ...preference
})

test('a team without choices of its own is the same as all teams', () => {
  expect(getTeamNotificationSummary(makeTeamPreference({}), allTeamsEventSettings)).toBe(
    'Same as all teams'
  )
})

test('a muted team says so, whatever else it has', () => {
  const mutedPreference = makeTeamPreference({isMuted: true, events: []})
  expect(getTeamNotificationSummary(mutedPreference, allTeamsEventSettings)).toBe('Muted')
})

test('own choices that match all teams, in any order, are the same', () => {
  const sameChoices = allTeamsEventSettings.map((setting) => ({
    ...setting,
    ways: setting.ways.toReversed()
  }))
  expect(
    getTeamNotificationSummary(makeTeamPreference({events: sameChoices}), allTeamsEventSettings)
  ).toBe('Same as all teams')
})

test('only the events that differ are named', () => {
  const ownChoices: NotificationEventSetting[] = [
    {event: 'meetingStart', ways: ['push'], deliverableWays: ['push', 'slack']},
    {event: 'meetingEnd', ways: ['email', 'slack'], deliverableWays: ['email', 'push', 'slack']},
    {event: 'MENTIONED', ways: ['app', 'email'], deliverableWays: ['app', 'email', 'push', 'slack']}
  ]
  expect(
    getTeamNotificationSummary(makeTeamPreference({events: ownChoices}), allTeamsEventSettings)
  ).toBe('Different: meeting starts, mentions and replies')
})
