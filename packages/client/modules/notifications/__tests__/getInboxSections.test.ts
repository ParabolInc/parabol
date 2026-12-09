import getInboxSections from '../getInboxSections'
import makeInboxWhatsNewEntry from '../whatsNew/__tests__/makeInboxWhatsNewEntry'
import makeInboxNotification from './makeInboxNotification'

test('puts unread and held notifications first and the rest after, each in list order', () => {
  const sections = getInboxSections(
    [
      makeInboxNotification('r1', 'READ'),
      makeInboxNotification('u1', 'UNREAD'),
      makeInboxNotification('h1', 'READ'),
      makeInboxNotification('r2', 'CLICKED'),
      makeInboxNotification('u2', 'UNREAD')
    ],
    new Set(['h1'])
  )
  expect(sections.unread.map(({id}) => id)).toEqual(['u1', 'h1', 'u2'])
  expect(sections.read.map(({id}) => id)).toEqual(['r1', 'r2'])
})

test('keeps a read burst in Unread while any of its notifications is held', () => {
  const makeReadBurst = (newestId: string, olderId: string) =>
    makeInboxNotification(newestId, 'READ', {
      burst: {notificationIds: [newestId, olderId], unreadIds: [], teamNames: ['Design', 'Ops']}
    })
  const sections = getInboxSections(
    [makeReadBurst('k0', 'k1'), makeReadBurst('k5', 'k6')],
    new Set(['k1'])
  )
  expect(sections.unread.map(({id}) => id)).toEqual(['k0'])
  expect(sections.read.map(({id}) => id)).toEqual(['k5'])
})

test('unread entries are cards', () => {
  const sections = getInboxSections([makeInboxNotification('u1', 'UNREAD')], new Set(), [
    makeInboxWhatsNewEntry('WhatsNew:unreadEntry', 'UNREAD')
  ])
  expect(sections.whatsNew.map(({id}) => id)).toEqual(['WhatsNew:unreadEntry'])
  expect(sections.unread.map(({id}) => id)).toEqual(['u1'])
  expect(sections.readWhatsNew).toEqual([])
})

test('an entry opened while unread stays a card', () => {
  const sections = getInboxSections([], new Set(['WhatsNew:openedEntry']), [
    makeInboxWhatsNewEntry('WhatsNew:openedEntry', 'READ')
  ])
  expect(sections.whatsNew.map(({id}) => id)).toEqual(['WhatsNew:openedEntry'])
  expect(sections.readWhatsNew).toEqual([])
})

test('an entry read elsewhere goes under Read', () => {
  const sections = getInboxSections([makeInboxNotification('r1', 'READ')], new Set(), [
    makeInboxWhatsNewEntry('WhatsNew:readElsewhereEntry', 'READ')
  ])
  expect(sections.whatsNew).toEqual([])
  expect(sections.readWhatsNew.map(({id}) => id)).toEqual(['WhatsNew:readElsewhereEntry'])
  expect(sections.read.map(({id}) => id)).toEqual(['r1'])
})

const readAfter = '2026-11-09T00:00:00'

test('a read entry delivered before the Read window leaves the Inbox', () => {
  const sections = getInboxSections(
    [],
    new Set(),
    [
      makeInboxWhatsNewEntry('WhatsNew:beforeWindowEntry', 'READ', {
        createdAt: '2026-11-08T10:00:00'
      }),
      makeInboxWhatsNewEntry('WhatsNew:inWindowEntry', 'READ', {createdAt: '2026-11-10T10:00:00'})
    ],
    readAfter
  )
  expect(sections.whatsNew).toEqual([])
  expect(sections.readWhatsNew.map(({id}) => id)).toEqual(['WhatsNew:inWindowEntry'])
})

test('an entry from before the Read window stays a card while unread or held', () => {
  const sections = getInboxSections(
    [],
    new Set(['WhatsNew:openedEntry']),
    [
      makeInboxWhatsNewEntry('WhatsNew:unreadEntry', 'UNREAD', {createdAt: '2026-11-01T10:00:00'}),
      makeInboxWhatsNewEntry('WhatsNew:openedEntry', 'READ', {createdAt: '2026-11-01T10:00:00'})
    ],
    readAfter
  )
  expect(sections.whatsNew.map(({id}) => id)).toEqual([
    'WhatsNew:unreadEntry',
    'WhatsNew:openedEntry'
  ])
  expect(sections.readWhatsNew).toEqual([])
})
