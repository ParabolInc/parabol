import makeInboxNotification from '../../__tests__/makeInboxNotification'
import getHistorySections from '../getHistorySections'
import type {HistoryMeetingRowData, HistoryNotificationRow} from '../HistoryRow'

const now = new Date('2026-11-26T15:00:00').getTime()

const makeNotificationRow = (id: string, createdAt: string): HistoryNotificationRow => ({
  ...makeInboxNotification(id, 'READ', {createdAt}),
  kind: 'notification'
})

const makeMeetingRow = (id: string, createdAt: string): HistoryMeetingRowData => ({
  kind: 'meeting',
  id,
  createdAt,
  burstCandidate: null,
  burst: null,
  scope: {kind: 'team', option: {id: 'team1', name: 'C Team'}},
  timelineEventRef: {
    ' $fragmentSpreads': {HistoryMeetingRow_timelineEvent: true}
  }
})

const retroThisMorning = makeMeetingRow('e1', '2026-11-26T08:00:00')
const standupYesterday = makeMeetingRow('e2', '2026-11-25T10:00:00')

test('starts a new section when a label comes back after another', () => {
  const mentionLaterToday = makeNotificationRow('n3', '2026-11-26T07:00:00')
  const sections = getHistorySections([retroThisMorning, standupYesterday, mentionLaterToday], now)
  expect(sections).toEqual([
    {key: 'Today-0', label: 'Today', rows: [retroThisMorning]},
    {key: 'Last 7 days-0', label: 'Last 7 days', rows: [standupYesterday]},
    {key: 'Today-1', label: 'Today', rows: [mentionLaterToday]}
  ])
})

test('a row added at the top of a section keeps its key', () => {
  const mentionJustNow = makeNotificationRow('n4', '2026-11-26T14:00:00')
  const keysBefore = getHistorySections([retroThisMorning, standupYesterday], now).map(
    ({key}) => key
  )
  const keysAfter = getHistorySections(
    [mentionJustNow, retroThisMorning, standupYesterday],
    now
  ).map(({key}) => key)
  expect(keysAfter).toEqual(keysBefore)
})
