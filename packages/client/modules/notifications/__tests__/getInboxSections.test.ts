import getInboxSections from '../getInboxSections'
import makeInboxNotification from './makeInboxNotification'

test('puts unread and held notifications first and the rest after, each in list order', () => {
  const sections = getInboxSections(
    [
      makeInboxNotification('r1', 'READ'),
      makeInboxNotification('u1', 'UNREAD'),
      makeInboxNotification('h1', 'READ'),
      makeInboxNotification('r2', 'CLICKED'),
      makeInboxNotification('u2', 'UNREAD')
    ],
    new Set(['h1'])
  )
  expect(sections.unread.map(({id}) => id)).toEqual(['u1', 'h1', 'u2'])
  expect(sections.read.map(({id}) => id)).toEqual(['r1', 'r2'])
})

test('keeps a read burst in Unread while any of its notifications is held', () => {
  const makeReadBurst = (newestId: string, olderId: string) =>
    makeInboxNotification(newestId, 'READ', {
      burst: {notificationIds: [newestId, olderId], unreadIds: [], teamNames: ['Design', 'Ops']}
    })
  const sections = getInboxSections(
    [makeReadBurst('k0', 'k1'), makeReadBurst('k5', 'k6')],
    new Set(['k1'])
  )
  expect(sections.unread.map(({id}) => id)).toEqual(['k0'])
  expect(sections.read.map(({id}) => id)).toEqual(['k5'])
})
