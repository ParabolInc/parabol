import getNewestUnreadNotificationId from '../getNewestUnreadNotificationId'

test('picks the first unread notification in list order', () => {
  expect(
    getNewestUnreadNotificationId([
      {id: 'n1', status: 'READ'},
      {id: 'n2', status: 'UNREAD'},
      {id: 'n3', status: 'UNREAD'}
    ])
  ).toBe('n2')
})

test('skips clicked notifications, which are not unread', () => {
  expect(
    getNewestUnreadNotificationId([
      {id: 'n1', status: 'CLICKED'},
      {id: 'n2', status: 'UNREAD'}
    ])
  ).toBe('n2')
})

test('picks nothing when every notification is read', () => {
  expect(
    getNewestUnreadNotificationId([
      {id: 'n1', status: 'READ'},
      {id: 'n2', status: 'CLICKED'}
    ])
  ).toBeNull()
})

test('picks nothing from an empty list', () => {
  expect(getNewestUnreadNotificationId([])).toBeNull()
})
