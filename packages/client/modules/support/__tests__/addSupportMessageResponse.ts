const createdAt = '2026-11-30T14:40:00.000Z'

const addSupportMessageResponse = {
  addSupportMessage: {
    thread: {
      id: 't',
      subject: 'Billing',
      status: 'open',
      threadStatus: 'open',
      isStaffStarted: false,
      lastMessageAt: createdAt,
      resolvedAt: null,
      resolvedBy: null,
      unreadCount: 0,
      isStaffOnline: true,
      organization: {id: 'o', name: 'Acme', picture: null, tier: 'team', billingTier: 'team'},
      startedBy: {name: 'Jo'},
      lastMessage: {
        id: 'm',
        author: {userId: null, name: 'Maya', isStaff: true},
        plaintextContent: 'Billing'
      },
      members: [],
      typingAuthors: [],
      messages: [
        {
          id: 'm',
          isInternal: false,
          createdAt,
          editedAt: null,
          content: '{}',
          author: {
            userId: null,
            name: 'Maya',
            picture: 'https://parabol.test/maya.png',
            isStaff: true
          }
        }
      ]
    },
    user: {id: 'u', unreadNotificationCount: 0, supportInbox: {openCount: 3, waitingOnUsCount: 0}}
  }
}

export default addSupportMessageResponse
