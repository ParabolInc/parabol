import getHistoryMeetingLines, {type HistoryMeetingCounts} from '../getHistoryMeetingLines'

type MeetingInput = HistoryMeetingCounts & {teamName: string | null; createdAt: string}

beforeEach(() => {
  jest.useFakeTimers({now: new Date('2026-11-26T15:00:00')})
})

afterEach(() => {
  jest.useRealTimers()
})

const getLines = (meeting: MeetingInput) => getHistoryMeetingLines(meeting, Date.now())

describe('the boards’ rows', () => {
  test('a standup', () => {
    expect(
      getLines({
        meetingType: 'teamPrompt',
        teamName: 'C Team',
        createdAt: '2026-11-22T10:00:00',
        responseCount: 6,
        commentCount: 4,
        taskCount: 2
      })
    ).toEqual({
      placeLine: 'C Team · Standup · Nov 22',
      countsLine: '6 responses · 4 replies · 2 tasks'
    })
  })

  test('a retrospective', () => {
    expect(
      getLines({
        meetingType: 'retrospective',
        teamName: 'C Team',
        createdAt: '2026-11-19T10:00:00',
        reflectionCount: 38,
        topicCount: 12,
        taskCount: 5
      })
    ).toEqual({
      placeLine: 'C Team · Retrospective · Nov 19',
      countsLine: '38 reflections · 12 topics · 5 tasks'
    })
  })

  test('a team check-in', () => {
    expect(
      getLines({
        meetingType: 'action',
        teamName: 'Demo',
        createdAt: '2026-11-05T10:00:00',
        agendaItemCount: 5,
        commentCount: 12,
        taskCount: 3
      })
    ).toEqual({
      placeLine: 'Demo · Team Check-in · Nov 5',
      countsLine: '5 agenda items · 12 comments · 3 tasks'
    })
  })

  test('a team health check has no counts line, whatever counts it carries', () => {
    expect(
      getLines({
        meetingType: 'teamHealth',
        teamName: 'C Team',
        createdAt: '2026-11-02T10:00:00',
        commentCount: 3,
        taskCount: 1
      })
    ).toEqual({placeLine: 'C Team · Team Health · Nov 2', countsLine: null})
  })

  test('a sprint poker', () => {
    expect(
      getLines({
        meetingType: 'poker',
        teamName: 'C Team',
        createdAt: '2026-11-10T10:00:00',
        storyCount: 1,
        commentCount: 0
      })
    ).toEqual({
      placeLine: 'C Team · Sprint Poker · Nov 10',
      countsLine: '1 story · 0 comments'
    })
  })
})

describe('singulars', () => {
  test('a retrospective', () => {
    expect(
      getLines({
        meetingType: 'retrospective',
        teamName: 'C Team',
        createdAt: '2026-11-19T10:00:00',
        reflectionCount: 1,
        topicCount: 1,
        taskCount: 1
      }).countsLine
    ).toBe('1 reflection · 1 topic · 1 task')
  })

  test('a standup', () => {
    expect(
      getLines({
        meetingType: 'teamPrompt',
        teamName: 'C Team',
        createdAt: '2026-11-22T10:00:00',
        responseCount: 1,
        commentCount: 1,
        taskCount: 1
      }).countsLine
    ).toBe('1 response · 1 reply · 1 task')
  })

  test('a team check-in', () => {
    expect(
      getLines({
        meetingType: 'action',
        teamName: 'Demo',
        createdAt: '2026-11-05T10:00:00',
        agendaItemCount: 1,
        commentCount: 1,
        taskCount: 0
      }).countsLine
    ).toBe('1 agenda item · 1 comment · 0 tasks')
  })
})

describe('the place line', () => {
  test('shows the date even for a meeting from today', () => {
    expect(
      getLines({meetingType: 'teamPrompt', teamName: 'C Team', createdAt: '2026-11-26T14:00:00'})
        .placeLine
    ).toBe('C Team · Standup · Nov 26')
  })

  test('adds the year by the now argument, not by the system clock', () => {
    const nextYearArgument = new Date('2027-01-05T10:00:00').getTime()
    expect(
      getHistoryMeetingLines(
        {meetingType: 'teamPrompt', teamName: 'C Team', createdAt: '2026-12-31T10:00:00'},
        nextYearArgument
      ).placeLine
    ).toBe('C Team · Standup · Dec 31, 2026')
  })

  test('adds the year for a meeting from before this year', () => {
    expect(
      getLines({meetingType: 'retrospective', teamName: 'C Team', createdAt: '2025-09-02T10:00:00'})
        .placeLine
    ).toBe('C Team · Retrospective · Sep 2, 2025')
  })
})

describe('counts a meeting does not report', () => {
  test('are left out of the line', () => {
    expect(
      getLines({
        meetingType: 'retrospective',
        teamName: 'C Team',
        createdAt: '2026-11-19T10:00:00',
        reflectionCount: 38,
        topicCount: 12,
        taskCount: null
      }).countsLine
    ).toBe('38 reflections · 12 topics')
  })

  test('leave no line when none is reported', () => {
    expect(
      getLines({meetingType: 'retrospective', teamName: 'C Team', createdAt: '2026-11-19T10:00:00'})
        .countsLine
    ).toBeNull()
  })

  test('ignore counts that belong to another meeting type', () => {
    expect(
      getLines({
        meetingType: 'teamPrompt',
        teamName: 'C Team',
        createdAt: '2026-11-22T10:00:00',
        responseCount: 6,
        reflectionCount: 38,
        storyCount: 9
      }).countsLine
    ).toBe('6 responses')
  })
})

test('a meeting with no team leaves the team out of its place line', () => {
  expect(
    getLines({meetingType: 'teamHealth', teamName: null, createdAt: '2026-11-22T10:00:00'})
  ).toEqual({placeLine: 'Team Health · Nov 22', countsLine: null})
})
