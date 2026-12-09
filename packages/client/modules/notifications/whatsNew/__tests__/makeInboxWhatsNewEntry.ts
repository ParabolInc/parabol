import type {InboxWhatsNewEntry} from '../useInboxWhatsNew'

const makeInboxWhatsNewEntry = (
  id: string,
  status: InboxWhatsNewEntry['status'] = 'UNREAD',
  overrides: Partial<Omit<InboxWhatsNewEntry, 'id' | 'status'>> = {}
): InboxWhatsNewEntry => {
  const createdAt = overrides.createdAt ?? '2026-12-04T10:00:00'
  const whatsNewEntryNode = {
    id,
    title: 'Fixture entry',
    body: ['Fixture paragraph.'],
    thumbnailUrl: 'https://example.com/fixture-entry-thumbnail.png',
    createdAt
  }
  return {
    id,
    status,
    createdAt,
    searchText: '',
    scope: null,
    burst: null,
    whatsNewEntryRef: whatsNewEntryNode as unknown as InboxWhatsNewEntry['whatsNewEntryRef'],
    ...overrides
  }
}

export default makeInboxWhatsNewEntry
