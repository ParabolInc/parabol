import getSupportInboxEmptyLine from '../getSupportInboxEmptyLine'
import getSupportThreadPerson from '../getSupportThreadPerson'
import getSupportThreadStatusLabel from '../getSupportThreadStatusLabel'

test.each([
  ['open', null, 'No open conversations.'],
  ['waitingOnUs', null, 'Nothing is waiting on us.'],
  ['resolved', null, 'No resolved conversations yet.'],
  ['resolved', 'acme', 'No conversations match “acme”.']
] as const)('an empty %s list with search %j reads %s', (filter, search, line) => {
  expect(getSupportInboxEmptyLine(filter, search)).toBe(line)
})
test.each([
  ['a resolved thread', {status: 'resolved', lastMessage: {author: {isStaff: false}}}, 'Resolved'],
  [
    'a customer wrote last',
    {status: 'open', lastMessage: {author: {isStaff: false}}},
    'Waiting on us'
  ],
  ['a deleted account wrote last', {status: 'open', lastMessage: {author: null}}, 'Waiting on us'],
  ['staff wrote last', {status: 'open', lastMessage: {author: {isStaff: true}}}, 'Open'],
  ['no public message yet', {status: 'open', lastMessage: null}, 'Open']
] as const)('%s reads %s', (_name, thread, label) => {
  expect(getSupportThreadStatusLabel(thread)).toBe(label)
})
test('a staff-started thread is about its billing leaders, and a deleted starter reads Deleted User', () => {
  expect(getSupportThreadPerson({isStaffStarted: true, startedBy: {name: 'Maya'}}).name).toBe(
    'Billing Leaders'
  )
  expect(getSupportThreadPerson({isStaffStarted: false, startedBy: null}).name).toBe('Deleted User')
  expect(
    getSupportThreadPerson({
      isStaffStarted: false,
      startedBy: {name: 'Jordan', email: 'jordan@acme.co', orgRole: 'BILLING_LEADER'}
    })
  ).toEqual({name: 'Jordan', email: 'jordan@acme.co', orgRole: 'BILLING_LEADER'})
})
