import getInboxReadRows from '../getInboxReadRows'
import makeInboxWhatsNewEntry from '../whatsNew/__tests__/makeInboxWhatsNewEntry'
import makeInboxNotification from './makeInboxNotification'

test('read notifications and read entries merge newest first', () => {
  const readRows = getInboxReadRows({
    pinned: [],
    whatsNew: [],
    unread: [],
    read: [
      makeInboxNotification('n1', 'READ', {createdAt: '2026-12-08T10:00:00'}),
      makeInboxNotification('n2', 'CLICKED', {createdAt: '2026-12-06T10:00:00'}),
      makeInboxNotification('n3', 'READ', {createdAt: '2026-12-02T10:00:00'})
    ],
    readWhatsNew: [
      makeInboxWhatsNewEntry('WhatsNew:olderEntry', 'READ', {createdAt: '2026-12-01T10:00:00'}),
      makeInboxWhatsNewEntry('WhatsNew:newerEntry', 'READ', {createdAt: '2026-12-07T10:00:00'})
    ]
  })
  expect(readRows.map(({kind, row}) => [kind, row.id])).toEqual([
    ['notification', 'n1'],
    ['whatsNew', 'WhatsNew:newerEntry'],
    ['notification', 'n2'],
    ['notification', 'n3'],
    ['whatsNew', 'WhatsNew:olderEntry']
  ])
})

test('notifications keep their list order with no entry to merge', () => {
  const readNotifications = [
    makeInboxNotification('n1', 'READ', {createdAt: '2026-12-02T10:00:00'}),
    makeInboxNotification('n2', 'READ', {createdAt: '2026-12-08T10:00:00'})
  ]
  const readRows = getInboxReadRows({
    pinned: [],
    whatsNew: [],
    unread: [],
    read: readNotifications,
    readWhatsNew: []
  })
  expect(readRows.map(({row}) => row.id)).toEqual(['n1', 'n2'])
})
