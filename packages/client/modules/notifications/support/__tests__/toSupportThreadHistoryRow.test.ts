import toSupportThreadHistoryRow from '../toSupportThreadHistoryRow'

const supportThreadNode = Object.assign(
  {
    ' $fragmentSpreads': {SupportThreadListRow_thread: true}
  } as const,
  {
    id: 'supportThread:open',
    lastMessageAt: '2026-12-03T09:45:00',
    organization: {id: 'org1', name: 'Acme'}
  }
)

test('a conversation becomes a supportThread row dated by its latest message, scoped to its organization', () => {
  expect(toSupportThreadHistoryRow(supportThreadNode)).toEqual({
    kind: 'supportThread',
    id: 'supportThread:open',
    createdAt: '2026-12-03T09:45:00',
    burstCandidate: null,
    burst: null,
    scope: {kind: 'organization', option: {id: 'org1', name: 'Acme'}},
    supportThreadRef: supportThreadNode
  })
})
