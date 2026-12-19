import getSelectedHistoryItem from '../getSelectedHistoryItem'

test('a notification param selects that notification', () => {
  expect(getSelectedHistoryItem('?notification=n1')).toEqual({kind: 'notification', id: 'n1'})
})

test('a meeting param selects that meeting', () => {
  expect(getSelectedHistoryItem('?meeting=e1')).toEqual({kind: 'meeting', id: 'e1'})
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

test('a conversation is selected by supportThread', () => {
  expect(getSelectedHistoryItem('?supportThread=supportThread1')).toEqual({
    kind: 'supportThread',
    id: 'supportThread1'
  })
  expect(getSelectedHistoryItem('?supportThread=')).toBeNull()
})

test.each([
  {search: '?meeting=e1&notification=n1', winner: {kind: 'notification', id: 'n1'}},
  {
    search: '?whatsNew=WhatsNew:embedBlocks&notification=n1',
    winner: {kind: 'notification', id: 'n1'}
  },
  {search: '?whatsNew=WhatsNew:embedBlocks&meeting=e1', winner: {kind: 'meeting', id: 'e1'}},
  {
    search: '?supportThread=supportThread1&notification=n1',
    winner: {kind: 'notification', id: 'n1'}
  },
  {search: '?supportThread=supportThread1&meeting=e1', winner: {kind: 'meeting', id: 'e1'}},
  {
    search: '?supportThread=supportThread1&whatsNew=WhatsNew:embedBlocks',
    winner: {kind: 'whatsNew', id: 'WhatsNew:embedBlocks'}
  }
])(
  'with two params, notification beats meeting beats whatsNew beats supportThread: $search',
  ({search, winner}) => {
    expect(getSelectedHistoryItem(search)).toEqual(winner)
  }
)
