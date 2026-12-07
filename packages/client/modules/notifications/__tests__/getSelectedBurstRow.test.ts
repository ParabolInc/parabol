import getSelectedBurstRow from '../getSelectedBurstRow'
import type {HistoryRow} from '../history/HistoryRow'
import makeInboxNotification from './makeInboxNotification'

const designResearchOps = {
  notificationIds: ['k1', 'k2', 'k3'],
  unreadIds: ['k2'],
  teamNames: ['Design', 'Research', 'Ops']
}
const inboxRows = [
  makeInboxNotification('n1', 'UNREAD'),
  makeInboxNotification('k1', 'UNREAD', {burst: designResearchOps}),
  makeInboxNotification('n2', 'READ')
]

test.each(['k1', 'k2', 'k3'])(
  'a link to burst member %s stands for its burst row',
  (selectedId) => {
    expect(getSelectedBurstRow(inboxRows, selectedId)).toEqual({
      selectedRowId: 'k1',
      selectedBurst: designResearchOps
    })
  }
)

test('a link to a plain row stands for that row, with no burst', () => {
  expect(getSelectedBurstRow(inboxRows, 'n2')).toEqual({selectedRowId: 'n2', selectedBurst: null})
})

test('a link to an id in no row keeps that id, with no burst', () => {
  expect(getSelectedBurstRow(inboxRows, 'gone')).toEqual({
    selectedRowId: 'gone',
    selectedBurst: null
  })
})

test('nothing selected stands for no row', () => {
  expect(getSelectedBurstRow(inboxRows, null)).toEqual({selectedRowId: null, selectedBurst: null})
})

const historyRows: HistoryRow[] = [
  {
    kind: 'meeting',
    id: 'event1',
    createdAt: '2026-12-04T11:00:00.000Z',
    burstCandidate: null,
    burst: null,
    scope: {kind: 'team', option: {id: 'team1', name: 'C Team'}},
    timelineEventRef: Object.assign(
      {
        ' $fragmentSpreads': {
          TimelineEvent_timelineEvent: true,
          HistoryMeetingRow_timelineEvent: true
        }
      } as const,
      {id: 'event1'}
    )
  },
  {...makeInboxNotification('k1', 'READ', {burst: designResearchOps}), kind: 'notification'}
]

test.each(['k1', 'k3'])(
  'in History a link to burst member %s stands for its burst row',
  (selectedId) => {
    expect(getSelectedBurstRow(historyRows, selectedId)).toEqual({
      selectedRowId: 'k1',
      selectedBurst: designResearchOps
    })
  }
)

test('in History a meeting stands for its own row, with no burst', () => {
  expect(getSelectedBurstRow(historyRows, 'event1')).toEqual({
    selectedRowId: 'event1',
    selectedBurst: null
  })
})
