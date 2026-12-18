import getNowCards, {type NowCard} from '../getNowCards'
import {nowMeeting, nowSeries, nowTeam, viewerId} from './nowCardFixtures'

const keysOf = (cards: NowCard[]) => cards.map((card) => card.key)
const isNeverIdle = () => false

test('orders series groups, then scheduled series, then series meetings, then other meetings, newest first', () => {
  const seriesMeeting = nowMeeting('seriesMeeting', 'teamA', '2026-02-01', null)
  const groupMeeting = nowMeeting('groupMeeting', 'teamA', '2026-02-05', null)
  const teams = [
    nowTeam(
      [
        seriesMeeting,
        groupMeeting,
        nowMeeting('olderOpenInSeries', 'teamA', '2026-01-20', null),
        nowMeeting('oneOffOld', 'teamA', '2026-02-02'),
        nowMeeting('oneOffNew', 'teamA', '2026-02-03')
      ],
      [
        nowSeries('groupedA', 'teamA', '2026-01-03', {
          groupId: 'g1',
          mostRecentMeeting: groupMeeting
        }),
        nowSeries('scheduledOld', 'teamA', '2026-01-05'),
        nowSeries('scheduledNew', 'teamA', '2026-01-06'),
        nowSeries('withMeeting', 'teamA', '2026-01-01', {mostRecentMeeting: seriesMeeting})
      ]
    ),
    nowTeam([], [nowSeries('groupedB', 'teamB', '2026-01-02', {groupId: 'g1'})])
  ]
  const cards = getNowCards({teams, viewerId, teamFilterIds: null, isIdle: isNeverIdle})
  expect(keysOf(cards)).toEqual([
    'group-g1',
    'series-scheduledNew',
    'series-scheduledOld',
    'seriesMeeting',
    'oneOffNew',
    'oneOffOld'
  ])
  expect(cards[3]).toEqual({kind: 'meeting', key: 'seriesMeeting', meeting: seriesMeeting})
})

test('drops a cancelled series but keeps its open meeting as a meeting card', () => {
  const lastMeeting = nowMeeting('lastMeeting', 'teamA', '2026-02-01', '2026-02-02')
  const teams = [
    nowTeam(
      [lastMeeting],
      [
        nowSeries('cancelled', 'teamA', '2026-01-01', {
          cancelledAt: '2026-02-02',
          mostRecentMeeting: lastMeeting
        })
      ]
    )
  ]
  expect(keysOf(getNowCards({teams, viewerId, teamFilterIds: null, isIdle: isNeverIdle}))).toEqual([
    'lastMeeting'
  ])
})

test('gives a series group card only to its owner', () => {
  const groupMeeting = nowMeeting('groupMeeting', 'teamA', '2026-02-05', null)
  const teams = [
    nowTeam(
      [groupMeeting],
      [
        nowSeries('groupedA', 'teamA', '2026-01-03', {
          groupId: 'g1',
          ownerUserId: 'someoneElse',
          mostRecentMeeting: groupMeeting
        })
      ]
    ),
    nowTeam(
      [],
      [nowSeries('groupedB', 'teamB', '2026-01-02', {groupId: 'g1', ownerUserId: 'someoneElse'})]
    )
  ]
  expect(keysOf(getNowCards({teams, viewerId, teamFilterIds: null, isIdle: isNeverIdle}))).toEqual([
    'series-groupedB',
    'groupMeeting'
  ])
})

test('adds the sibling series the owner is not on to the group, once each', () => {
  const groupedB = nowSeries('groupedB', 'teamB', '2026-01-02', {groupId: 'g1'})
  const siblingC = nowSeries('siblingC', 'teamC', '2026-01-01', {groupId: 'g1'})
  const teams = [
    nowTeam(
      [],
      [
        nowSeries('groupedA', 'teamA', '2026-01-03', {
          groupId: 'g1',
          groupSeries: [groupedB, siblingC]
        })
      ]
    ),
    nowTeam([], [groupedB])
  ]
  const cards = getNowCards({teams, viewerId, teamFilterIds: null, isIdle: isNeverIdle})
  expect(cards).toHaveLength(1)
  const [groupCard] = cards
  if (groupCard?.kind !== 'seriesGroup') throw new Error('expected a series group card')
  expect(groupCard.group.series.map(({id}) => id)).toEqual(['groupedA', 'groupedB', 'siblingC'])
})

test('leaves a cancelled sibling series out of the group', () => {
  const liveSibling = nowSeries('liveSibling', 'teamB', '2026-01-02', {groupId: 'g1'})
  const cancelledSibling = nowSeries('cancelledSibling', 'teamC', '2026-01-01', {
    groupId: 'g1',
    cancelledAt: '2026-02-02'
  })
  const teams = [
    nowTeam(
      [],
      [
        nowSeries('groupedA', 'teamA', '2026-01-03', {
          groupId: 'g1',
          groupSeries: [liveSibling, cancelledSibling]
        })
      ]
    )
  ]
  const cards = getNowCards({teams, viewerId, teamFilterIds: null, isIdle: isNeverIdle})
  expect(cards).toHaveLength(1)
  const [groupCard] = cards
  if (groupCard?.kind !== 'seriesGroup') throw new Error('expected a series group card')
  expect(groupCard.group.series.map(({id}) => id)).toEqual(['groupedA', 'liveSibling'])
})

test('narrows every card to the team filter, and a group left with one series becomes that series card', () => {
  const groupMeetingB = nowMeeting('groupMeetingB', 'teamB', '2026-02-05', null)
  const teams = [
    nowTeam(
      [nowMeeting('oneOffA', 'teamA', '2026-02-01')],
      [
        nowSeries('groupedA', 'teamA', '2026-01-03', {groupId: 'g1'}),
        nowSeries('groupedA2', 'teamA', '2026-01-04', {groupId: 'g2'}),
        nowSeries('groupedA3', 'teamA', '2026-01-07', {groupId: 'g3'}),
        nowSeries('groupedA4', 'teamA', '2026-01-08', {groupId: 'g3'}),
        nowSeries('scheduledA', 'teamA', '2026-01-05')
      ]
    ),
    nowTeam(
      [groupMeetingB, nowMeeting('oneOffB', 'teamB', '2026-02-02')],
      [
        nowSeries('groupedB', 'teamB', '2026-01-02', {
          groupId: 'g1',
          mostRecentMeeting: groupMeetingB
        }),
        nowSeries('groupedB2', 'teamB', '2026-01-01', {groupId: 'g2'}),
        nowSeries('scheduledB', 'teamB', '2026-01-06')
      ]
    )
  ]
  expect(
    keysOf(getNowCards({teams, viewerId, teamFilterIds: ['teamB'], isIdle: isNeverIdle}))
  ).toEqual(['series-groupedB2', 'groupMeetingB', 'series-scheduledB', 'oneOffB'])
})

test('keeps a series as a normal card when the viewer sees only one series of its group', () => {
  const teams = [nowTeam([], [nowSeries('loneGrouped', 'teamA', '2026-01-01', {groupId: 'g1'})])]
  expect(keysOf(getNowCards({teams, viewerId, teamFilterIds: null, isIdle: isNeverIdle}))).toEqual([
    'series-loneGrouped'
  ])
})

test("a team filter that matches none of the viewer's teams leaves no cards", () => {
  const teams = [
    nowTeam(
      [nowMeeting('oneOffA', 'teamA', '2026-02-01')],
      [nowSeries('scheduledA', 'teamA', '2026-01-05')]
    )
  ]
  expect(
    getNowCards({teams, viewerId, teamFilterIds: ['teamTheViewerLeft'], isIdle: isNeverIdle})
  ).toEqual([])
})

test('no teams, no cards', () => {
  expect(getNowCards({teams: [], viewerId, teamFilterIds: null, isIdle: isNeverIdle})).toEqual([])
})

const makeIsIdle =
  (...idleMeetingIds: string[]) =>
  (candidate: {id: string}) =>
    idleMeetingIds.includes(candidate.id)
const groupedTeams = (groupMeeting: ReturnType<typeof nowMeeting>) => [
  nowTeam(
    [groupMeeting],
    [nowSeries('groupedA', 'teamA', '2026-01-03', {groupId: 'g1', mostRecentMeeting: groupMeeting})]
  ),
  nowTeam([], [nowSeries('groupedB', 'teamB', '2026-01-02', {groupId: 'g1'})])
]

test('leaves idle meetings out of Now and keeps the rest in order', () => {
  const seriesMeeting = nowMeeting('seriesMeeting', 'teamA', '2026-02-01', null)
  const teams = [
    nowTeam(
      [
        seriesMeeting,
        nowMeeting('oneOffOld', 'teamA', '2026-02-02'),
        nowMeeting('oneOffNew', 'teamA', '2026-02-03')
      ],
      [
        nowSeries('scheduled', 'teamA', '2026-01-05'),
        nowSeries('withMeeting', 'teamA', '2026-01-01', {mostRecentMeeting: seriesMeeting})
      ]
    )
  ]
  const isIdle = makeIsIdle('seriesMeeting', 'oneOffNew')
  expect(keysOf(getNowCards({teams, viewerId, teamFilterIds: null, isIdle}))).toEqual([
    'series-scheduled',
    'oneOffOld'
  ])
})

test('guard: keeps a series group card when a meeting in its group is idle', () => {
  const teams = groupedTeams(nowMeeting('groupMeeting', 'teamA', '2026-02-05', null))
  const isIdle = makeIsIdle('groupMeeting')
  expect(keysOf(getNowCards({teams, viewerId, teamFilterIds: null, isIdle}))).toEqual(['group-g1'])
})

test('a group narrowed to one series by the team filter drops that series’ idle meeting', () => {
  const teams = groupedTeams(nowMeeting('groupMeeting', 'teamA', '2026-02-05', null))
  const isIdle = makeIsIdle('groupMeeting')
  expect(keysOf(getNowCards({teams, viewerId, teamFilterIds: ['teamA'], isIdle}))).toEqual([])
})

test('leaves a meeting with an end date to Ending soon and keeps the rest in order', () => {
  const endingSeriesMeeting = {
    ...nowMeeting('endingSeriesMeeting', 'teamA', '2026-02-01', null),
    autoEndsAt: '2026-12-20T10:00:00.000Z'
  }
  const teams = [
    nowTeam(
      [
        endingSeriesMeeting,
        {
          ...nowMeeting('endingOneOff', 'teamA', '2026-02-02'),
          autoEndsAt: '2026-12-21T10:00:00.000Z'
        },
        nowMeeting('liveOneOff', 'teamA', '2026-02-03')
      ],
      [
        nowSeries('withEndingMeeting', 'teamA', '2026-01-01', {
          mostRecentMeeting: endingSeriesMeeting
        })
      ]
    )
  ]
  expect(keysOf(getNowCards({teams, viewerId, teamFilterIds: null, isIdle: isNeverIdle}))).toEqual([
    'liveOneOff'
  ])
})

test('keeps a series’ last meeting that Parabol already ended, which is completed, not ending', () => {
  const autoEndedMeeting = {
    ...nowMeeting('autoEndedMeeting', 'teamA', '2026-02-01', null),
    autoEndsAt: '2026-12-10T10:00:00.000Z',
    endedAt: '2026-12-10T10:05:00.000Z'
  }
  const teams = [
    nowTeam([], [nowSeries('weekly', 'teamA', '2026-01-01', {mostRecentMeeting: autoEndedMeeting})])
  ]
  expect(keysOf(getNowCards({teams, viewerId, teamFilterIds: null, isIdle: isNeverIdle}))).toEqual([
    'autoEndedMeeting'
  ])
})
