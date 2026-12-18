import {DAY} from '~/utils/date/relativeDate'
import getActivitiesNow, {type ActivitiesNowInput} from '../getActivitiesNow'
import getDefaultIdlePicks from '../getDefaultIdlePicks'
import getIdleMeetings from '../getIdleMeetings'
import type {NowTeam} from '../getNowCards'
import {checkInPhases, stageIdsBeforeAgenda} from './idleMeetingFixtures'
import {nowMeeting, nowSeries, nowTeam, viewerId} from './nowCardFixtures'

const now = Date.parse('2026-12-02T12:00:00.000Z')
const idleMeeting = (id: string, teamId: string, idleDays: number) => ({
  ...nowMeeting(id, teamId, '2026-06-01'),
  updatedAt: new Date(now - idleDays * DAY).toISOString()
})
const clearingCheckIn = (id: string, teamId: string, idleDays: number) => ({
  ...idleMeeting(id, teamId, idleDays),
  meetingType: 'action' as const,
  phases: checkInPhases(stageIdsBeforeAgenda),
  facilitatorStageId: 'agenda1'
})
type ActivitiesNowOptions = Partial<Omit<ActivitiesNowInput, 'teams' | 'viewerId' | 'now'>>
const activitiesNowOf = (teams: NowTeam[], options: ActivitiesNowOptions = {}) =>
  getActivitiesNow({
    teams,
    viewerId,
    now,
    teamFilterIds: null,
    hasLandedWithResult: false,
    isIdleEndRunning: false,
    ...options
  })
const cardKeysOf = (teams: NowTeam[], options: ActivitiesNowOptions = {}) =>
  activitiesNowOf(teams, options).nowCards.map(({key}) => key)

test('drops idle meetings from Now and counts them', () => {
  const teams = [
    nowTeam([nowMeeting('fresh', 'teamA', '2026-12-01'), idleMeeting('stale', 'teamA', 30)], [])
  ]
  expect(cardKeysOf(teams)).toEqual(['fresh'])
  expect(activitiesNowOf(teams).idleMeetingCount).toBe(1)
})

test('counts idle meetings on every team while the team filter narrows Now (D5)', () => {
  const teams = [
    nowTeam([nowMeeting('fresh', 'teamA', '2026-12-01')], []),
    nowTeam([idleMeeting('staleElsewhere', 'teamB', 40)], [])
  ]
  expect(cardKeysOf(teams, {teamFilterIds: ['teamA']})).toEqual(['fresh'])
  expect(activitiesNowOf(teams, {teamFilterIds: ['teamA']})).toMatchObject({
    idleMeetingCount: 1,
    idleNudgeCounts: {readyCount: 1, needsLookCount: 0}
  })
})

test('calls Now quiet only when every open meeting is idle and no team filter is set (D2)', () => {
  const allIdleTeams = [nowTeam([idleMeeting('stale', 'teamA', 30)], [])]
  const someIdleTeams = [
    nowTeam([nowMeeting('fresh', 'teamA', '2026-12-01'), idleMeeting('stale', 'teamA', 30)], [])
  ]
  expect(activitiesNowOf(allIdleTeams).isNowQuiet).toBe(true)
  expect(activitiesNowOf(allIdleTeams, {teamFilterIds: ['teamA']}).isNowQuiet).toBe(false)
  expect(activitiesNowOf(someIdleTeams).isNowQuiet).toBe(false)
  expect(activitiesNowOf([nowTeam([], [])]).isNowQuiet).toBe(false)
})

test('counts what the review will pick and the old meetings left for a look', () => {
  const teams = [
    nowTeam(
      [
        idleMeeting('oldRetro', 'teamA', 40),
        idleMeeting('olderRetro', 'teamA', 100),
        clearingCheckIn('oldCheckIn', 'teamA', 45),
        idleMeeting('recentRetro', 'teamA', 10)
      ],
      []
    )
  ]
  const {idleNudgeCounts} = activitiesNowOf(teams)
  expect(idleNudgeCounts).toEqual({readyCount: 2, needsLookCount: 1})
  expect(idleNudgeCounts?.readyCount).toBe(
    getDefaultIdlePicks(getIdleMeetings(teams, now)).pickedIds.size
  )
})

test('counts a meeting idle 30 days as idle and keeps one idle 29 days on Now', () => {
  const teams = [
    nowTeam(
      [idleMeeting('thirtyDays', 'teamA', 30), idleMeeting('twentyNineDays', 'teamA', 29)],
      []
    )
  ]
  expect(cardKeysOf(teams)).toEqual(['twentyNineDays'])
  expect(activitiesNowOf(teams)).toMatchObject({
    idleMeetingCount: 1,
    idleNudgeCounts: {readyCount: 1, needsLookCount: 0}
  })
})

test('keeps a meeting idle 10 days on Now, with no nudge and no idle link', () => {
  const teams = [nowTeam([idleMeeting('recentRetro', 'teamA', 10)], [])]
  expect(cardKeysOf(teams)).toEqual(['recentRetro'])
  expect(activitiesNowOf(teams)).toMatchObject({
    idleNudgeCounts: null,
    idleMeetingCount: 0,
    isIdleLinkShown: false
  })
})

test('swaps the quiet link for the nudge while a meeting is idle 30 days or more', () => {
  expect(activitiesNowOf([nowTeam([idleMeeting('oldRetro', 'teamA', 40)], [])])).toMatchObject({
    idleNudgeCounts: {readyCount: 1, needsLookCount: 0},
    isIdleLinkShown: false
  })
})

test('holds the nudge back on the visit that landed with a result, showing the quiet link', () => {
  const teams = [nowTeam([idleMeeting('oldRetro', 'teamA', 40)], [])]
  expect(activitiesNowOf(teams, {hasLandedWithResult: true})).toMatchObject({
    idleNudgeCounts: null,
    idleMeetingCount: 1,
    isIdleLinkShown: true
  })
})

test('holds the nudge back while a bulk end runs in this tab, showing the quiet link', () => {
  const teams = [nowTeam([idleMeeting('oldRetro', 'teamA', 40)], [])]
  expect(activitiesNowOf(teams, {isIdleEndRunning: true})).toMatchObject({
    idleNudgeCounts: null,
    idleMeetingCount: 1,
    isIdleLinkShown: true
  })
})

test('shows neither the nudge nor the quiet link when nothing is idle', () => {
  expect(
    activitiesNowOf([nowTeam([nowMeeting('fresh', 'teamA', '2026-12-01')], [])])
  ).toMatchObject({
    idleNudgeCounts: null,
    isIdleLinkShown: false
  })
})

test('keeps a series meeting whose scheduled end is ahead on Now, neither idle nor old', () => {
  const seriesRetro = {
    ...idleMeeting('seriesRetro', 'teamA', 40),
    meetingSeries: {cancelledAt: null},
    scheduledEndTime: new Date(now + DAY).toISOString()
  }
  const teams = [
    nowTeam(
      [seriesRetro],
      [nowSeries('retros', 'teamA', '2026-06-01', {mostRecentMeeting: seriesRetro})]
    )
  ]
  expect(cardKeysOf(teams)).toEqual(['seriesRetro'])
  expect(activitiesNowOf(teams)).toMatchObject({idleMeetingCount: 0, idleNudgeCounts: null})
})

const endingSoonMeeting = (id: string, teamId: string, autoEndsAt: string) => ({
  ...nowMeeting(id, teamId, '2026-06-01'),
  autoEndsAt
})

test('hands the meetings with an end date to Ending soon and keeps them off Now', () => {
  const teams = [
    nowTeam(
      [
        nowMeeting('fresh', 'teamA', '2026-12-01'),
        endingSoonMeeting('laterEnd', 'teamA', '2027-01-10T09:00:00.000Z'),
        endingSoonMeeting('sooner', 'teamA', '2027-01-02T09:00:00.000Z')
      ],
      []
    )
  ]
  const {nowCards, endingSoonMeetings} = activitiesNowOf(teams)
  expect(nowCards.map(({key}) => key)).toEqual(['fresh'])
  expect(endingSoonMeetings.map(({id}) => id)).toEqual(['sooner', 'laterEnd'])
})

test('calls Now quiet when every open meeting is ending soon, even with a team filter', () => {
  const teams = [nowTeam([endingSoonMeeting('ending', 'teamA', '2027-01-02T09:00:00.000Z')], [])]
  expect(activitiesNowOf(teams).isNowQuiet).toBe(true)
  expect(activitiesNowOf(teams, {teamFilterIds: ['teamA']}).isNowQuiet).toBe(true)
})

test('does not call Now quiet while a meeting is on it, or when nothing is ending soon', () => {
  const withFresh = [
    nowTeam(
      [
        nowMeeting('fresh', 'teamA', '2026-12-01'),
        endingSoonMeeting('ending', 'teamA', '2027-01-02T09:00:00.000Z')
      ],
      []
    )
  ]
  expect(activitiesNowOf(withFresh).isNowQuiet).toBe(false)
  expect(activitiesNowOf([nowTeam([], [])]).isNowQuiet).toBe(false)
})
