import type {SupportThreadRow_thread$key} from '../../../../__generated__/SupportThreadRow_thread.graphql'
import type {InboxSupportThread} from '../useInboxSupportThreads'

const acme = {id: 'o1', name: 'Acme'}

const makeInboxSupportThread = (
  id: string,
  overrides: Partial<Omit<InboxSupportThread, 'id'>> = {}
): InboxSupportThread => {
  const unreadCount = overrides.unreadCount ?? 0
  const isOpen = overrides.isOpen ?? true
  const createdAt = overrides.createdAt ?? '2026-12-04T10:00:00'
  const supportThreadNode = {
    id,
    status: isOpen ? 'open' : 'resolved',
    lastMessageAt: createdAt,
    unreadCount,
    isStaffOnline: false,
    lastMessage: {
      plaintextContent: 'Done. Your trial is extended to Dec 14.',
      author: {userId: null, name: 'Maya', isStaff: true}
    },
    members: [
      {name: 'Jordan', isStaff: false},
      {name: 'Maya', isStaff: true}
    ],
    typingAuthors: []
  }
  return {
    id,
    status: unreadCount > 0 ? 'UNREAD' : 'READ',
    isOpen,
    unreadCount,
    createdAt,
    searchText: '',
    scope: {kind: 'organization', option: acme},
    burst: null,
    supportThreadRef: supportThreadNode as unknown as SupportThreadRow_thread$key,
    ...overrides
  }
}

export default makeInboxSupportThread
