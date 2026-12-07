import type {NotificationStatusEnum} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import groupNotificationBursts from '../groupNotificationBursts'
import type {InboxNotification} from '../useInboxNotifications'
import makeInboxNotification from './makeInboxNotification'

const newestRemovalTime = Date.parse('2026-12-04T10:00:00.000Z')
const danaLee = 'user2'
const acme = 'org1'

const toCreatedAt = (msBeforeNewest: number) =>
  new Date(newestRemovalTime - msBeforeNewest).toISOString()

const makeRemoval = (
  id: string,
  msBeforeNewest: number,
  teamName: string,
  status: NotificationStatusEnum = 'UNREAD',
  {evictorId = danaLee, organizationId = acme, organizationName = 'Acme'} = {}
) =>
  makeInboxNotification(id, status, {
    createdAt: toCreatedAt(msBeforeNewest),
    searchText: `Dana Lee\n${teamName}`,
    scope: {kind: 'team', option: {id: `team-${teamName}`, name: teamName}},
    burstCandidate: {evictorId, organizationId, organizationName, teamName}
  })

const makeOtherNotification = (id: string, msBeforeNewest: number) =>
  makeInboxNotification(id, 'UNREAD', {createdAt: toCreatedAt(msBeforeNewest)})

const getIds = (rows: readonly InboxNotification[]) => rows.map(({id}) => id)
const getBurstIds = (rows: readonly InboxNotification[]) =>
  rows.map(({burst}) => burst?.notificationIds ?? null)

const designResearchOps = () => [
  makeRemoval('k1', 0, 'Design'),
  makeRemoval('k2', 2_000, 'Research'),
  makeRemoval('k3', 4_000, 'Ops', 'READ')
]

test('folds removals by the same person from one organization within a minute into the newest', () => {
  const removals = designResearchOps()
  expect(groupNotificationBursts(removals)).toEqual([
    {
      ...removals[0],
      searchText: expect.any(String),
      burst: {
        notificationIds: ['k1', 'k2', 'k3'],
        unreadIds: ['k1', 'k2'],
        teamNames: ['Design', 'Research', 'Ops']
      }
    }
  ])
})

test('a removal exactly a minute after the newest still joins; one a millisecond later stands alone', () => {
  const rows = groupNotificationBursts([
    makeRemoval('k1', 0, 'Design'),
    makeRemoval('k2', 60_000, 'Research'),
    makeRemoval('k3', 60_001, 'Ops')
  ])
  expect(getIds(rows)).toEqual(['k1', 'k3'])
  expect(getBurstIds(rows)).toEqual([['k1', 'k2'], null])
})

test('does not chain past a minute from the newest', () => {
  const rows = groupNotificationBursts([
    makeRemoval('k1', 0, 'Design'),
    makeRemoval('k2', 40_000, 'Research'),
    makeRemoval('k3', 80_000, 'Ops')
  ])
  expect(getIds(rows)).toEqual(['k1', 'k3'])
  expect(getBurstIds(rows)).toEqual([['k1', 'k2'], null])
})

test('keeps different people or organizations apart', () => {
  const globex = {organizationId: 'org2', organizationName: 'Globex'}
  const samKim = {evictorId: 'user3'}
  const rows = groupNotificationBursts([
    makeRemoval('k1', 0, 'Design'),
    makeRemoval('k2', 0, 'Research', 'UNREAD', globex),
    makeRemoval('k3', 0, 'Ops', 'UNREAD', samKim),
    makeRemoval('k4', 1_000, 'Sales'),
    makeRemoval('k5', 1_000, 'Legal', 'UNREAD', globex)
  ])
  expect(getIds(rows)).toEqual(['k1', 'k2', 'k3'])
  expect(getBurstIds(rows)).toEqual([['k1', 'k4'], ['k2', 'k5'], null])
})

test('keeps other notifications in place around a burst', () => {
  const firstOther = makeOtherNotification('x1', 0)
  const secondOther = makeOtherNotification('x2', 2_000)
  const rows = groupNotificationBursts([
    firstOther,
    makeRemoval('k1', 1_000, 'Design'),
    secondOther,
    makeRemoval('k2', 3_000, 'Research')
  ])
  expect(getIds(rows)).toEqual(['x1', 'k1', 'x2'])
  expect(getBurstIds(rows)).toEqual([null, ['k1', 'k2'], null])
  expect(rows[0]).toBe(firstOther)
  expect(rows[2]).toBe(secondOther)
})

test('stands a burst at its newest removal when an older one is listed first', () => {
  const rows = groupNotificationBursts([
    makeRemoval('k2', 1_000, 'Research'),
    makeRemoval('k1', 0, 'Design')
  ])
  expect(getIds(rows)).toEqual(['k1'])
  expect(getBurstIds(rows)).toEqual([['k1', 'k2']])
})

test('a burst is unread while any of its removals is', () => {
  const statusesOf = (newestStatus: NotificationStatusEnum, olderStatus: NotificationStatusEnum) =>
    groupNotificationBursts([
      makeRemoval('k1', 0, 'Design', newestStatus),
      makeRemoval('k2', 1_000, 'Research', olderStatus)
    ]).map(({status, burst}) => [status, burst?.unreadIds])
  expect(statusesOf('READ', 'UNREAD')).toEqual([['UNREAD', ['k2']]])
  expect(statusesOf('READ', 'READ')).toEqual([['READ', []]])
  expect(statusesOf('CLICKED', 'READ')).toEqual([['CLICKED', []]])
})

test('finds a burst by any of its teams', () => {
  const [burstRow] = groupNotificationBursts(designResearchOps())
  expect(burstRow!.searchText).toBe('Dana Lee\nDesign\nDana Lee\nResearch\nDana Lee\nOps\nAcme')
})

test('finds a burst by the organization it names, and a lone removal by its own names only', () => {
  const loneRemoval = makeRemoval('k9', 3_600_000, 'Sales')
  const [burstRow, loneRow] = groupNotificationBursts([...designResearchOps(), loneRemoval])
  expect(burstRow!.searchText.split('\n').at(-1)).toBe('Acme')
  expect(loneRow).toBe(loneRemoval)
  expect(loneRow!.searchText).toBe('Dana Lee\nSales')
})

test('a lone removal is a plain row', () => {
  const removal = makeRemoval('k1', 0, 'Design')
  const rows = groupNotificationBursts([
    removal,
    makeRemoval('k2', 0, 'Ops', 'UNREAD', {evictorId: 'user3'})
  ])
  expect(rows[0]).toBe(removal)
  expect(rows.map(({burst}) => burst)).toEqual([null, null])
})

interface NotificationRow extends InboxNotification {
  kind: 'notification'
}

interface MeetingRow {
  kind: 'meeting'
  id: string
  createdAt: string
  burstCandidate: null
}

const makeNotificationRow = (id: string, createdAt: string, teamName: string): NotificationRow => ({
  ...makeRemoval(id, 0, teamName),
  createdAt,
  kind: 'notification'
})

const makeMeetingRow = (id: string, createdAt: string): MeetingRow => ({
  kind: 'meeting',
  id,
  createdAt,
  burstCandidate: null
})

test('keeps a meeting row in place between two removals of one burst', () => {
  const newerRemoval = makeNotificationRow('removal-a', '2026-12-04T10:00:30.000Z', 'Design')
  const standupMeeting = makeMeetingRow('meeting-1', '2026-12-04T10:00:20.000Z')
  const olderRemoval = makeNotificationRow('removal-b', '2026-12-04T10:00:10.000Z', 'Research')
  const rows = groupNotificationBursts<NotificationRow, MeetingRow>([
    newerRemoval,
    standupMeeting,
    olderRemoval
  ])
  expect(rows).toEqual([
    {
      ...newerRemoval,
      searchText: expect.any(String),
      burst: {
        notificationIds: ['removal-a', 'removal-b'],
        unreadIds: ['removal-a', 'removal-b'],
        teamNames: ['Design', 'Research']
      }
    },
    standupMeeting
  ])
  expect(rows[1]).toBe(standupMeeting)
})

test('never groups a meeting row', () => {
  const firstMeeting = makeMeetingRow('meeting-1', '2026-12-04T10:00:30.000Z')
  const secondMeeting = makeMeetingRow('meeting-2', '2026-12-04T10:00:20.000Z')
  const rows = groupNotificationBursts<NotificationRow, MeetingRow>([firstMeeting, secondMeeting])
  expect(rows).toHaveLength(2)
  expect(rows[0]).toBe(firstMeeting)
  expect(rows[1]).toBe(secondMeeting)
})

test('a burst row keeps the extra fields of its newest member', () => {
  const [burstRow] = groupNotificationBursts<NotificationRow, MeetingRow>([
    makeNotificationRow('removal-a', '2026-12-04T10:00:30.000Z', 'Design'),
    makeNotificationRow('removal-b', '2026-12-04T10:00:10.000Z', 'Research')
  ])
  expect(burstRow).toMatchObject({
    kind: 'notification',
    id: 'removal-a',
    burst: {notificationIds: ['removal-a', 'removal-b']}
  })
})
