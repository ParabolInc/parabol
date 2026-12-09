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

test('a What’s new entry is selected by whatsNew', () => {
  expect(getSelectedHistoryItem('?whatsNew=WhatsNew:embedBlocks')).toEqual({
    kind: 'whatsNew',
    id: 'WhatsNew:embedBlocks'
  })
  expect(getSelectedHistoryItem('?whatsNew=')).toBeNull()
})

test('notification wins over whatsNew', () => {
  expect(getSelectedHistoryItem('?whatsNew=WhatsNew:embedBlocks&notification=n1')).toEqual({
    kind: 'notification',
    id: 'n1'
  })
})

test('meeting wins over whatsNew', () => {
  expect(getSelectedHistoryItem('?whatsNew=WhatsNew:embedBlocks&meeting=e1')).toEqual({
    kind: 'meeting',
    id: 'e1'
  })
})

test('a conversation is selected by thread', () => {
  expect(getSelectedHistoryItem('?thread=thread1')).toEqual({kind: 'thread', id: 'thread1'})
  expect(getSelectedHistoryItem('?thread=')).toBeNull()
})

test('thread comes after notification, meeting and whatsNew', () => {
  expect(getSelectedHistoryItem('?thread=thread1&notification=n1')).toEqual({
    kind: 'notification',
    id: 'n1'
  })
  expect(getSelectedHistoryItem('?thread=thread1&meeting=e1')).toEqual({kind: 'meeting', id: 'e1'})
  expect(getSelectedHistoryItem('?thread=thread1&whatsNew=WhatsNew:embedBlocks')).toEqual({
    kind: 'whatsNew',
    id: 'WhatsNew:embedBlocks'
  })
})
