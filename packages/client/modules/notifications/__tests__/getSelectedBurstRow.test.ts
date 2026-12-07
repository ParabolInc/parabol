import getSelectedBurstRow from '../getSelectedBurstRow'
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
