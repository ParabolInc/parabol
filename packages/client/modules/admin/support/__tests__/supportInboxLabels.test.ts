import formatSupportInboxAge from '../formatSupportInboxAge'
import getSupportInboxEmptyLine from '../getSupportInboxEmptyLine'
import getSupportRoleLabel from '../getSupportRoleLabel'
import getSupportThreadPerson from '../getSupportThreadPerson'
import getSupportThreadStatusLabel from '../getSupportThreadStatusLabel'
import getSupportTierLabel, {getSupportPlanLabel} from '../getSupportTierLabel'

const now = new Date(2026, 10, 30, 15, 0)
test.each([
  [new Date(2026, 10, 30, 14, 59, 30), 'now'],
  [new Date(2026, 10, 30, 14, 58), '2m'],
  [new Date(2026, 10, 30, 14, 0), '1h'],
  [new Date(2026, 10, 28, 15, 0), 'Sat'],
  [new Date(2026, 10, 20, 15, 0), 'Nov 20'],
  [new Date(2025, 10, 20, 15, 0), 'Nov 20, 2025']
])('a message at %s is %s old', (date, label) => {
  expect(formatSupportInboxAge(date, now)).toBe(label)
})
test.each([
  ['open', null, 'No open conversations.'],
  ['waitingOnUs', null, 'Nothing is waiting on us.'],
  ['resolved', null, 'No resolved conversations yet.'],
  ['resolved', 'acme', 'No conversations match “acme”.']
] as const)('an empty %s list with search %j reads %s', (filter, search, line) => {
  expect(getSupportInboxEmptyLine(filter, search)).toBe(line)
})
test.each([
  ['starter', 'starter', 'Starter', 'Starter Plan'],
  ['team', 'team', 'Team Plan', 'Team Plan'],
  ['enterprise', 'enterprise', 'Enterprise', 'Enterprise Plan'],
  ['team', 'starter', 'Free Trial', 'Free Trial']
] as const)(
  'tier %s paid as %s is %s in a row and %s in a header',
  (tier, billingTier, rowLabel, planLabel) => {
    expect(getSupportTierLabel({tier, billingTier})).toBe(rowLabel)
    expect(getSupportPlanLabel({tier, billingTier})).toBe(planLabel)
  }
)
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
test('a staff-started thread is about its billing leaders, and a deleted starter reads Deleted user', () => {
  expect(getSupportThreadPerson({isStaffStarted: true, startedBy: {name: 'Maya'}}).name).toBe(
    'Billing leaders'
  )
  expect(getSupportThreadPerson({isStaffStarted: false, startedBy: null}).name).toBe('Deleted user')
  expect(
    getSupportThreadPerson({
      isStaffStarted: false,
      startedBy: {name: 'Jordan', email: 'jordan@acme.co', orgRole: 'BILLING_LEADER'}
    })
  ).toEqual({name: 'Jordan', email: 'jordan@acme.co', orgRole: 'BILLING_LEADER'})
})
test.each([
  ['BILLING_LEADER', 'Billing Leader'],
  ['ORG_ADMIN', 'Org Admin'],
  [null, null]
] as const)('the role %s reads %s', (role, label) => {
  expect(getSupportRoleLabel(role)).toBe(label)
})
