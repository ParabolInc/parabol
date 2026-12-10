import getInboxSections from '../getInboxSections'
import makeInboxSupportThread from '../support/__tests__/makeInboxSupportThread'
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

describe('support conversations', () => {
  const getPinnedIds = (
    supportThreads: Parameters<typeof getInboxSections>[4],
    heldUnreadIds: ReadonlySet<string> = new Set(),
    selectedRowId: string | null = null
  ) =>
    getInboxSections([], heldUnreadIds, [], null, supportThreads, selectedRowId).pinned.map(
      ({id}) => id
    )

  test('open conversations and resolved ones with unread messages are pinned, newest first', () => {
    const supportThreads = [
      makeInboxSupportThread('supportThread:newestOpen', {createdAt: '2026-12-08T11:00:00'}),
      makeInboxSupportThread('supportThread:resolvedUnread', {
        isOpen: false,
        unreadCount: 2,
        createdAt: '2026-12-07T11:00:00'
      }),
      makeInboxSupportThread('supportThread:olderOpen', {createdAt: '2026-12-01T11:00:00'})
    ]
    const sections = getInboxSections(
      [makeInboxNotification('u1')],
      new Set(),
      [],
      null,
      supportThreads
    )
    expect(sections.pinned.map(({id}) => id)).toEqual([
      'supportThread:newestOpen',
      'supportThread:resolvedUnread',
      'supportThread:olderOpen'
    ])
    expect(sections.unread.map(({id}) => id)).toEqual(['u1'])
  })

  test('a resolved, seen conversation is not in Inbox', () => {
    const resolvedSeenThread = makeInboxSupportThread('supportThread:resolvedSeen', {
      isOpen: false
    })
    const sections = getInboxSections([], new Set(), [], null, [resolvedSeenThread])
    expect(sections.pinned).toEqual([])
    expect(sections.read).toEqual([])
    expect(sections.readWhatsNew).toEqual([])
  })

  test('a resolved conversation opened while unread stays pinned after it is seen', () => {
    const seenThread = makeInboxSupportThread('supportThread:opened', {isOpen: false})
    expect(getPinnedIds([seenThread], new Set(['supportThread:opened']))).toEqual([
      'supportThread:opened'
    ])
  })

  test('a selected conversation stays pinned after it is resolved', () => {
    const resolvedThread = makeInboxSupportThread('supportThread:selected', {isOpen: false})
    expect(getPinnedIds([resolvedThread], new Set(), 'supportThread:selected')).toEqual([
      'supportThread:selected'
    ])
    expect(getPinnedIds([resolvedThread], new Set(), 'n1')).toEqual([])
  })

  test('a call without conversations has no Pinned section', () => {
    expect(getInboxSections([makeInboxNotification('u1')], new Set()).pinned).toEqual([])
  })
})
