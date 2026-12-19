import getActivitiesNow from '../getActivitiesNow'
import type {NowCardsInput, NowTeam} from '../getNowCards'
import {nowMeeting, nowTeam, viewerId} from './nowCardFixtures'

type ActivitiesNowOptions = Partial<Omit<NowCardsInput, 'teams' | 'viewerId'>>
const activitiesNowOf = (teams: NowTeam[], options: ActivitiesNowOptions = {}) =>
  getActivitiesNow({teams, viewerId, teamFilterIds: null, ...options})

const endingSoonMeeting = (id: string, teamId: string, autoEndsAt: string) => ({
  ...nowMeeting(id, teamId, '2026-06-01'),
  autoEndsAt
})

test('keeps a meeting from long ago on Now until it has an end date', () => {
  const teams = [nowTeam([nowMeeting('old', 'teamA', '2024-01-01')], [])]
  const {nowCards, endingSoonMeetings, isNowQuiet} = activitiesNowOf(teams)
  expect(nowCards.map(({key}) => key)).toEqual(['old'])
  expect(endingSoonMeetings).toEqual([])
  expect(isNowQuiet).toBe(false)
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
