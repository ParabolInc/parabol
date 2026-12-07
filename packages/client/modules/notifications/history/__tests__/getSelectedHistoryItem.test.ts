import getSelectedHistoryItem from '../getSelectedHistoryItem'

test('a notification param selects that notification', () => {
  expect(getSelectedHistoryItem('?notification=n1')).toEqual({kind: 'notification', id: 'n1'})
})

test('a meeting param selects that meeting', () => {
  expect(getSelectedHistoryItem('?meeting=e1')).toEqual({kind: 'meeting', id: 'e1'})
})

test('with both params the notification wins', () => {
  expect(getSelectedHistoryItem('?meeting=e1&notification=n1')).toEqual({
    kind: 'notification',
    id: 'n1'
  })
})

test('with neither param nothing is selected', () => {
  expect(getSelectedHistoryItem('')).toBeNull()
  expect(getSelectedHistoryItem('?about=team&teamId=t1')).toBeNull()
})

test('an empty value selects nothing', () => {
  expect(getSelectedHistoryItem('?notification=')).toBeNull()
  expect(getSelectedHistoryItem('?meeting=')).toBeNull()
  expect(getSelectedHistoryItem('?notification=&meeting=e1')).toEqual({kind: 'meeting', id: 'e1'})
})
