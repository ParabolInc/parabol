import getNowCards, {type NowCard, type NowTeam} from '../getNowCards'

const viewerId = 'viewer'
const meetingRefs = {MeetingCard_meeting: true, useSnacksForNewMeetings_meetings: true} as const
const seriesRefs = {MeetingSeriesGroupCard_series: true, ScheduledSeriesCard_series: true} as const

type TeamMeeting = NowTeam['activeMeetings'][number]
type TeamSeries = NowTeam['activeMeetingSeries'][number]

const meeting = (
  id: string,
  teamId: string,
  createdAt: string,
  seriesCancelledAt?: string | null
): TeamMeeting => ({
  id,
  teamId,
  createdAt,
  name: id,
  updatedAt: null,
  scheduledEndTime: null,
  meetingSeries: seriesCancelledAt === undefined ? null : {cancelledAt: seriesCancelledAt},
  ' $fragmentSpreads': meetingRefs
})

const series = (
  id: string,
  teamId: string,
  createdAt: string,
  fields: Partial<TeamSeries> = {}
): TeamSeries => ({
  id,
  teamId,
  createdAt,
  title: id,
  recurrenceRule: 'RRULE:FREQ=WEEKLY;BYDAY=MO',
  groupId: null,
  ownerUserId: viewerId,
  cancelledAt: null,
  mostRecentMeeting: null,
  groupSeries: [],
  ' $fragmentSpreads': seriesRefs,
  ...fields
})

const team = (activeMeetings: TeamMeeting[], activeMeetingSeries: TeamSeries[]): NowTeam => ({
  activeMeetings,
  activeMeetingSeries
})

const keysOf = (cards: NowCard[]) => cards.map((card) => card.key)
const isNeverIdle = () => false

test('orders series groups, then scheduled series, then series meetings, then other meetings, newest first', () => {
  const seriesMeeting = meeting('seriesMeeting', 'teamA', '2026-02-01', null)
  const groupMeeting = meeting('groupMeeting', 'teamA', '2026-02-05', null)
  const teams = [
    team(
      [
        seriesMeeting,
        groupMeeting,
        meeting('olderOpenInSeries', 'teamA', '2026-01-20', null),
        meeting('oneOffOld', 'teamA', '2026-02-02'),
        meeting('oneOffNew', 'teamA', '2026-02-03')
      ],
      [
        series('groupedA', 'teamA', '2026-01-03', {groupId: 'g1', mostRecentMeeting: groupMeeting}),
        series('scheduledOld', 'teamA', '2026-01-05'),
        series('scheduledNew', 'teamA', '2026-01-06'),
        series('withMeeting', 'teamA', '2026-01-01', {mostRecentMeeting: seriesMeeting})
      ]
    ),
    team([], [series('groupedB', 'teamB', '2026-01-02', {groupId: 'g1'})])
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
  const lastMeeting = meeting('lastMeeting', 'teamA', '2026-02-01', '2026-02-02')
  const teams = [
    team(
      [lastMeeting],
      [
        series('cancelled', 'teamA', '2026-01-01', {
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
  const groupMeeting = meeting('groupMeeting', 'teamA', '2026-02-05', null)
  const teams = [
    team(
      [groupMeeting],
      [
        series('groupedA', 'teamA', '2026-01-03', {
          groupId: 'g1',
          ownerUserId: 'someoneElse',
          mostRecentMeeting: groupMeeting
        })
      ]
    ),
    team(
      [],
      [series('groupedB', 'teamB', '2026-01-02', {groupId: 'g1', ownerUserId: 'someoneElse'})]
    )
  ]
  expect(keysOf(getNowCards({teams, viewerId, teamFilterIds: null, isIdle: isNeverIdle}))).toEqual([
    'series-groupedB',
    'groupMeeting'
  ])
})

test('adds the sibling series the owner is not on to the group, once each', () => {
  const groupedB = series('groupedB', 'teamB', '2026-01-02', {groupId: 'g1'})
  const siblingC = series('siblingC', 'teamC', '2026-01-01', {groupId: 'g1'})
  const teams = [
    team(
      [],
      [
        series('groupedA', 'teamA', '2026-01-03', {
          groupId: 'g1',
          groupSeries: [groupedB, siblingC]
        })
      ]
    ),
    team([], [groupedB])
  ]
  const cards = getNowCards({teams, viewerId, teamFilterIds: null, isIdle: isNeverIdle})
  expect(cards).toHaveLength(1)
  const [groupCard] = cards
  if (groupCard?.kind !== 'seriesGroup') throw new Error('expected a series group card')
  expect(groupCard.group.series.map(({id}) => id)).toEqual(['groupedA', 'groupedB', 'siblingC'])
})

test('leaves a cancelled sibling series out of the group', () => {
  const liveSibling = series('liveSibling', 'teamB', '2026-01-02', {groupId: 'g1'})
  const cancelledSibling = series('cancelledSibling', 'teamC', '2026-01-01', {
    groupId: 'g1',
    cancelledAt: '2026-02-02'
  })
  const teams = [
    team(
      [],
      [
        series('groupedA', 'teamA', '2026-01-03', {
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
  const groupMeetingB = meeting('groupMeetingB', 'teamB', '2026-02-05', null)
  const teams = [
    team(
      [meeting('oneOffA', 'teamA', '2026-02-01')],
      [
        series('groupedA', 'teamA', '2026-01-03', {groupId: 'g1'}),
        series('groupedA2', 'teamA', '2026-01-04', {groupId: 'g2'}),
        series('groupedA3', 'teamA', '2026-01-07', {groupId: 'g3'}),
        series('groupedA4', 'teamA', '2026-01-08', {groupId: 'g3'}),
        series('scheduledA', 'teamA', '2026-01-05')
      ]
    ),
    team(
      [groupMeetingB, meeting('oneOffB', 'teamB', '2026-02-02')],
      [
        series('groupedB', 'teamB', '2026-01-02', {
          groupId: 'g1',
          mostRecentMeeting: groupMeetingB
        }),
        series('groupedB2', 'teamB', '2026-01-01', {groupId: 'g2'}),
        series('scheduledB', 'teamB', '2026-01-06')
      ]
    )
  ]
  expect(
    keysOf(getNowCards({teams, viewerId, teamFilterIds: ['teamB'], isIdle: isNeverIdle}))
  ).toEqual(['series-groupedB2', 'groupMeetingB', 'series-scheduledB', 'oneOffB'])
})

test('keeps a series as a normal card when the viewer sees only one series of its group', () => {
  const teams = [team([], [series('loneGrouped', 'teamA', '2026-01-01', {groupId: 'g1'})])]
  expect(keysOf(getNowCards({teams, viewerId, teamFilterIds: null, isIdle: isNeverIdle}))).toEqual([
    'series-loneGrouped'
  ])
})

test("a team filter that matches none of the viewer's teams leaves no cards", () => {
  const teams = [
    team([meeting('oneOffA', 'teamA', '2026-02-01')], [series('scheduledA', 'teamA', '2026-01-05')])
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
const groupedTeams = (groupMeeting: ReturnType<typeof meeting>) => [
  team(
    [groupMeeting],
    [series('groupedA', 'teamA', '2026-01-03', {groupId: 'g1', mostRecentMeeting: groupMeeting})]
  ),
  team([], [series('groupedB', 'teamB', '2026-01-02', {groupId: 'g1'})])
]

test('leaves idle meetings out of Now and keeps the rest in order', () => {
  const seriesMeeting = meeting('seriesMeeting', 'teamA', '2026-02-01', null)
  const teams = [
    team(
      [
        seriesMeeting,
        meeting('oneOffOld', 'teamA', '2026-02-02'),
        meeting('oneOffNew', 'teamA', '2026-02-03')
      ],
      [
        series('scheduled', 'teamA', '2026-01-05'),
        series('withMeeting', 'teamA', '2026-01-01', {mostRecentMeeting: seriesMeeting})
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
  const teams = groupedTeams(meeting('groupMeeting', 'teamA', '2026-02-05', null))
  const isIdle = makeIsIdle('groupMeeting')
  expect(keysOf(getNowCards({teams, viewerId, teamFilterIds: null, isIdle}))).toEqual(['group-g1'])
})

test('a group narrowed to one series by the team filter drops that series’ idle meeting', () => {
  const teams = groupedTeams(meeting('groupMeeting', 'teamA', '2026-02-05', null))
  const isIdle = makeIsIdle('groupMeeting')
  expect(keysOf(getNowCards({teams, viewerId, teamFilterIds: ['teamA'], isIdle}))).toEqual([])
})
