import type {InboxWhatsNewEntry} from '../useInboxWhatsNew'

const makeInboxWhatsNewEntry = (
  id: string,
  status: InboxWhatsNewEntry['status'] = 'UNREAD',
  overrides: Partial<Omit<InboxWhatsNewEntry, 'id' | 'status'>> = {}
): InboxWhatsNewEntry => ({
  id,
  status,
  createdAt: '2026-12-04T10:00:00',
  searchText: '',
  scope: null,
  burst: null,
  ...overrides
})

export default makeInboxWhatsNewEntry
