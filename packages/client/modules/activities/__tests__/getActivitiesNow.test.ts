import {DAY} from '~/utils/date/relativeDate'
import getActivitiesNow from '../getActivitiesNow'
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
const activitiesNowOf = (teams: NowTeam[], teamFilterIds: string[] | null = null) =>
  getActivitiesNow({teams, viewerId, teamFilterIds, now})
const cardKeysOf = (teams: NowTeam[], teamFilterIds: string[] | null = null) =>
  activitiesNowOf(teams, teamFilterIds).nowCards.map(({key}) => key)

test('drops idle meetings from Now and counts them', () => {
  const teams = [
    nowTeam([nowMeeting('fresh', 'teamA', '2026-12-01'), idleMeeting('stale', 'teamA', 5)], [])
  ]
  expect(cardKeysOf(teams)).toEqual(['fresh'])
  expect(activitiesNowOf(teams).idleMeetingCount).toBe(1)
})

test('counts idle meetings on every team while the team filter narrows Now (D5)', () => {
  const teams = [
    nowTeam([nowMeeting('fresh', 'teamA', '2026-12-01')], []),
    nowTeam([idleMeeting('staleElsewhere', 'teamB', 40)], [])
  ]
  expect(cardKeysOf(teams, ['teamA'])).toEqual(['fresh'])
  expect(activitiesNowOf(teams, ['teamA'])).toMatchObject({
    idleMeetingCount: 1,
    idleNudgeCounts: {readyCount: 1, needsLookCount: 0, recentCount: 0}
  })
})

test('calls Now quiet only when every open meeting is idle and no team filter is set (D2)', () => {
  const allIdleTeams = [nowTeam([idleMeeting('stale', 'teamA', 6)], [])]
  const someIdleTeams = [
    nowTeam([nowMeeting('fresh', 'teamA', '2026-12-01'), idleMeeting('stale', 'teamA', 6)], [])
  ]
  expect(activitiesNowOf(allIdleTeams).isNowQuiet).toBe(true)
  expect(activitiesNowOf(allIdleTeams, ['teamA']).isNowQuiet).toBe(false)
  expect(activitiesNowOf(someIdleTeams).isNowQuiet).toBe(false)
  expect(activitiesNowOf([nowTeam([], [])]).isNowQuiet).toBe(false)
})

test('counts what the review will pick, the old meetings left for a look, and the recent ones', () => {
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
  expect(idleNudgeCounts).toEqual({readyCount: 2, needsLookCount: 1, recentCount: 1})
  expect(idleNudgeCounts?.readyCount).toBe(
    getDefaultIdlePicks(getIdleMeetings(teams, now)).pickedIds.size
  )
})

test('counts a meeting idle 30 days as old and one idle 29 days as recent', () => {
  const teams = [
    nowTeam(
      [idleMeeting('thirtyDays', 'teamA', 30), idleMeeting('twentyNineDays', 'teamA', 29)],
      []
    )
  ]
  expect(activitiesNowOf(teams).idleNudgeCounts).toEqual({
    readyCount: 1,
    needsLookCount: 0,
    recentCount: 1
  })
})

test('has no nudge while no meeting is idle 30 days or more', () => {
  const teams = [nowTeam([idleMeeting('recentRetro', 'teamA', 29)], [])]
  expect(activitiesNowOf(teams)).toMatchObject({idleNudgeCounts: null, idleMeetingCount: 1})
})

test('keeps a series meeting whose scheduled end is ahead on Now, neither idle nor old', () => {
  const seriesStandup = {
    ...idleMeeting('seriesStandup', 'teamA', 40),
    meetingSeries: {cancelledAt: null},
    scheduledEndTime: new Date(now + DAY).toISOString()
  }
  const teams = [
    nowTeam(
      [seriesStandup],
      [nowSeries('standups', 'teamA', '2026-06-01', {mostRecentMeeting: seriesStandup})]
    )
  ]
  expect(cardKeysOf(teams)).toEqual(['seriesStandup'])
  expect(activitiesNowOf(teams)).toMatchObject({idleMeetingCount: 0, idleNudgeCounts: null})
})
