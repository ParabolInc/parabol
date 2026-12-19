import getEndingSoonMeetings from '../getEndingSoonMeetings'
import {nowMeeting, nowSeries, nowTeam} from './nowCardFixtures'

const endingOn = (id: string, teamId: string, createdAt: string, autoEndsAt: string | null) => ({
  ...nowMeeting(id, teamId, createdAt),
  autoEndsAt
})
const idsOf = (meetings: ReadonlyArray<{id: string}>) => meetings.map(({id}) => id)

test('holds every meeting with an end date, soonest first', () => {
  const teams = [
    nowTeam(
      [
        endingOn('later', 'teamA', '2026-01-01', '2027-01-10T09:00:00.000Z'),
        endingOn('unmarked', 'teamA', '2026-01-02', null),
        endingOn('sooner', 'teamA', '2026-01-03', '2027-01-02T09:00:00.000Z')
      ],
      []
    ),
    nowTeam([endingOn('soonest', 'teamB', '2026-01-04', '2026-12-30T09:00:00.000Z')], [])
  ]
  expect(idsOf(getEndingSoonMeetings({teams, teamFilterIds: null}))).toEqual([
    'soonest',
    'sooner',
    'later'
  ])
})

test('puts the newest meeting first when end dates tie', () => {
  const sameInstant = '2027-01-02T09:00:00.000Z'
  const teams = [
    nowTeam(
      [
        endingOn('older', 'teamA', '2026-01-01', sameInstant),
        endingOn('newer', 'teamA', '2026-01-05', sameInstant),
        endingOn('middle', 'teamA', '2026-01-03', sameInstant)
      ],
      []
    )
  ]
  expect(idsOf(getEndingSoonMeetings({teams, teamFilterIds: null}))).toEqual([
    'newer',
    'middle',
    'older'
  ])
})

test('narrows to the team filter', () => {
  const teams = [
    nowTeam([endingOn('onTeamA', 'teamA', '2026-01-01', '2027-01-02T09:00:00.000Z')], []),
    nowTeam([endingOn('onTeamB', 'teamB', '2026-01-02', '2027-01-03T09:00:00.000Z')], [])
  ]
  expect(idsOf(getEndingSoonMeetings({teams, teamFilterIds: ['teamB']}))).toEqual(['onTeamB'])
})

test('lists a recurring meeting once, with the rest', () => {
  const seriesMeeting = endingOn('seriesMeeting', 'teamA', '2026-01-01', '2027-01-02T09:00:00.000Z')
  const teams = [
    nowTeam(
      [seriesMeeting],
      [nowSeries('series', 'teamA', '2026-01-01', {mostRecentMeeting: seriesMeeting})]
    )
  ]
  expect(idsOf(getEndingSoonMeetings({teams, teamFilterIds: null}))).toEqual(['seriesMeeting'])
})

test('has nothing to hold when no meeting has an end date', () => {
  const teams = [nowTeam([nowMeeting('live', 'teamA', '2026-01-01')], [])]
  expect(getEndingSoonMeetings({teams, teamFilterIds: null})).toEqual([])
})

test('leaves out a meeting that has ended, even though its end date was never cleared', () => {
  const teams = [
    nowTeam(
      [
        endingOn('ending', 'teamA', '2026-01-01', '2027-01-02T09:00:00.000Z'),
        {
          ...endingOn('autoEnded', 'teamA', '2026-01-02', '2026-12-10T09:00:00.000Z'),
          endedAt: '2026-12-10T09:05:00.000Z'
        }
      ],
      []
    )
  ]
  expect(idsOf(getEndingSoonMeetings({teams, teamFilterIds: null}))).toEqual(['ending'])
})
