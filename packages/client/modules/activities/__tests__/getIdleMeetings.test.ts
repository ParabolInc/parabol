import getIdleMeetings from '../getIdleMeetings'

const DAY_MS = 86_400_000
const now = Date.parse('2026-11-30T12:00:00.000Z')
const timeAgo = (ms: number) => new Date(now - ms).toISOString()
const timeAhead = (ms: number) => new Date(now + ms).toISOString()

test('lists every team’s idle open meetings with their idle days, keeping their fields', () => {
  const teams = [
    {
      activeMeetings: [
        {
          id: 'oldRetro',
          name: 'Retro #40',
          updatedAt: timeAgo(40 * DAY_MS),
          scheduledEndTime: null
        },
        {
          id: 'freshRetro',
          name: 'Retro #41',
          updatedAt: timeAgo(DAY_MS),
          scheduledEndTime: null
        }
      ]
    },
    {
      activeMeetings: [
        {
          id: 'seriesStandup',
          name: 'Standup',
          updatedAt: timeAgo(40 * DAY_MS),
          scheduledEndTime: timeAhead(DAY_MS)
        },
        {
          id: 'recentPoker',
          name: 'Poker',
          updatedAt: timeAgo(6 * DAY_MS),
          scheduledEndTime: null
        }
      ]
    },
    {activeMeetings: []}
  ]
  expect(getIdleMeetings(teams, now)).toEqual([
    {
      id: 'oldRetro',
      name: 'Retro #40',
      updatedAt: timeAgo(40 * DAY_MS),
      scheduledEndTime: null,
      idleDays: 40
    },
    {
      id: 'recentPoker',
      name: 'Poker',
      updatedAt: timeAgo(6 * DAY_MS),
      scheduledEndTime: null,
      idleDays: 6
    }
  ])
})

test('no teams, no idle meetings', () => {
  expect(getIdleMeetings([], now)).toEqual([])
})
