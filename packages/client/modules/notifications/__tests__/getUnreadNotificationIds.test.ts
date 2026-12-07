import getUnreadNotificationIds from '../getUnreadNotificationIds'

const designAndOps = (unreadIds: readonly string[]) => ({
  notificationIds: ['k1', 'k2'],
  unreadIds,
  teamNames: ['Design', 'Ops']
})

test.each([
  {status: 'UNREAD', unreadIds: ['n1']},
  {status: 'READ', unreadIds: []},
  {status: 'CLICKED', unreadIds: []}
] as const)('a single $status notification is unread by its own status', ({status, unreadIds}) => {
  expect(getUnreadNotificationIds({id: 'n1', status}, null)).toEqual(unreadIds)
  expect(getUnreadNotificationIds({id: 'n1', status}, undefined)).toEqual(unreadIds)
})

test.each(['UNREAD', 'READ', 'CLICKED'] as const)(
  'a burst is unread by its members, whatever the %s lead says',
  (status) => {
    expect(getUnreadNotificationIds({id: 'k1', status}, designAndOps(['k2']))).toEqual(['k2'])
    expect(getUnreadNotificationIds({id: 'k1', status}, designAndOps([]))).toEqual([])
  }
)
