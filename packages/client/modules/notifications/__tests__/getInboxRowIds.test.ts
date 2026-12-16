import getInboxRowIds from '../getInboxRowIds'
import makeInboxWhatsNewEntry from '../whatsNew/__tests__/makeInboxWhatsNewEntry'
import makeInboxNotification from './makeInboxNotification'

test('cards, then unread, then the merged Read rows', () => {
  const rowIds = getInboxRowIds({
    pinned: [],
    whatsNew: [
      makeInboxWhatsNewEntry('WhatsNew:unreadEntry', 'UNREAD', {createdAt: '2026-12-01T10:00:00'})
    ],
    unread: [makeInboxNotification('u1', 'UNREAD', {createdAt: '2026-12-08T10:00:00'})],
    read: [
      makeInboxNotification('r1', 'READ', {createdAt: '2026-12-07T10:00:00'}),
      makeInboxNotification('r2', 'READ', {createdAt: '2026-12-03T10:00:00'})
    ],
    readWhatsNew: [
      makeInboxWhatsNewEntry('WhatsNew:readEntry', 'READ', {createdAt: '2026-12-05T10:00:00'})
    ]
  })
  expect(rowIds).toEqual(['WhatsNew:unreadEntry', 'u1', 'r1', 'WhatsNew:readEntry', 'r2'])
})
