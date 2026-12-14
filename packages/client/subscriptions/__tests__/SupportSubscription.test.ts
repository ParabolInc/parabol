import {
  ConnectionHandler,
  commitLocalUpdate,
  createOperationDescriptor,
  Environment,
  Network,
  Observable,
  RecordSource,
  Store
} from 'relay-runtime'
import supportInboxPageQuery from '../../__generated__/SupportInboxPageQuery.graphql'
import type Atmosphere from '../../Atmosphere'
import SupportSubscription from '../SupportSubscription'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => jest.requireActual('../../__generated__/SupportSubscription.graphql').default
}))

const viewerId = 'staff1'
const yesterday = '2026-12-03T10:00:00.000Z'
const now = '2026-12-04T10:00:00.000Z'

const makeThread = (id: string, status: 'open' | 'resolved', lastMessageAt: string) => ({
  __typename: 'SupportThread',
  id,
  subject: 'Billing',
  status,
  isStaffStarted: false,
  lastMessageAt,
  organization: {id: 'org1', name: 'Acme', picture: null, tier: 'starter', billingTier: 'starter'},
  startedBy: {name: 'Maya', email: 'maya@acme.test', orgRole: 'BILLING_LEADER'},
  lastMessage: {id: `${id}:message`, author: {isStaff: false}},
  messages: [],
  members: []
})

const viewerInbox = (openCount: number, waitingOnUsCount: number) => ({
  id: viewerId,
  supportInbox: {openCount, waitingOnUsCount}
})

type SupportEventName =
  | 'CreateSupportThreadPayload'
  | 'AddSupportMessagePayload'
  | 'SetSupportThreadStatusPayload'

const makeEvent = (fieldName: SupportEventName, thread: ReturnType<typeof makeThread>) => ({
  supportSubscription: {
    fieldName,
    CreateSupportThreadPayload: null,
    AddSupportMessagePayload: null,
    UpdateSupportMessagePayload: null,
    SetSupportThreadStatusPayload: null,
    AddSupportThreadMemberPayload: null,
    SetSupportTypingPayload: null,
    [fieldName]: {thread, user: viewerInbox(2, 1)}
  }
})

type LoadedInbox = {
  filter?: 'open' | 'resolved'
  loadedThreads?: ReturnType<typeof makeThread>[]
  hasNextPage?: boolean
}

const hearEvent = (
  event: ReturnType<typeof makeEvent>,
  {
    filter = 'open',
    loadedThreads = [makeThread('t1', 'open', yesterday)],
    hasNextPage = false
  }: LoadedInbox = {}
) => {
  const environment = new Environment({
    network: Network.create(
      () => Observable.create(() => {}),
      () =>
        Observable.create((sink) => {
          sink.next({data: event})
          sink.complete()
        })
    ),
    store: new Store(new RecordSource())
  })
  const atmosphere = Object.assign(environment, {
    registerSubscription: () => 'supportSubscription',
    unregisterSub: () => {}
  }) as unknown as Atmosphere
  const inboxPage = createOperationDescriptor(supportInboxPageQuery, {
    filter,
    search: null,
    first: 25
  })
  atmosphere.commitPayload(inboxPage, {
    viewer: {
      id: viewerId,
      supportInbox: {
        threads: {
          edges: loadedThreads.map((thread) => ({cursor: thread.lastMessageAt, node: thread})),
          pageInfo: {endCursor: loadedThreads.at(-1)?.lastMessageAt ?? null, hasNextPage}
        },
        openCount: 1,
        waitingOnUsCount: 0
      }
    }
  })
  atmosphere.retain(inboxPage)
  SupportSubscription(atmosphere, {}, {navigate: jest.fn()})
  return atmosphere
}

const readOpenInbox = (atmosphere: Atmosphere) => {
  const threadIds: string[] = []
  const counts: Record<string, unknown> = {}
  commitLocalUpdate(atmosphere, (store) => {
    const inbox = store.getRoot().getLinkedRecord('viewer')?.getLinkedRecord('supportInbox')
    if (!inbox) return
    counts.openCount = inbox.getValue('openCount')
    counts.waitingOnUsCount = inbox.getValue('waitingOnUsCount')
    const openThreads = ConnectionHandler.getConnection(inbox, 'SupportInboxList_threads', {
      filter: 'open',
      search: null
    })
    openThreads?.getLinkedRecords('edges')?.forEach((edge) => {
      const node = edge?.getLinkedRecord('node')
      if (node) threadIds.push(node.getDataID())
    })
  })
  return {threadIds, counts}
}

test('a new open thread appears at the top of the unsearched Open list', () => {
  const atmosphere = hearEvent(
    makeEvent('CreateSupportThreadPayload', makeThread('t2', 'open', now))
  )
  expect(readOpenInbox(atmosphere).threadIds).toEqual(['t2', 't1'])
})

test('a reply in a thread the list already holds updates its row in place and adds no row', () => {
  const atmosphere = hearEvent(makeEvent('AddSupportMessagePayload', makeThread('t1', 'open', now)))
  expect(readOpenInbox(atmosphere).threadIds).toEqual(['t1'])
  expect(atmosphere.getStore().getSource().get('t1')?.lastMessageAt).toBe(now)
})

test('a reply that reopens a thread the list does not hold adds it', () => {
  const atmosphere = hearEvent(makeEvent('AddSupportMessagePayload', makeThread('t3', 'open', now)))
  expect(readOpenInbox(atmosphere).threadIds).toEqual(['t3', 't1'])
})

test('a reply in a resolved thread adds nothing', () => {
  const atmosphere = hearEvent(
    makeEvent('AddSupportMessagePayload', makeThread('t4', 'resolved', now))
  )
  expect(atmosphere.getStore().getSource().get('t4')?.status).toBe('resolved')
  expect(readOpenInbox(atmosphere).threadIds).toEqual(['t1'])
})

test('reopening a thread the list does not hold adds it', () => {
  const atmosphere = hearEvent(
    makeEvent('SetSupportThreadStatusPayload', makeThread('t5', 'open', now))
  )
  expect(readOpenInbox(atmosphere).threadIds).toEqual(['t5', 't1'])
})

test('the tab counts follow the payload', () => {
  const atmosphere = hearEvent(
    makeEvent('SetSupportThreadStatusPayload', makeThread('t1', 'resolved', yesterday))
  )
  expect(readOpenInbox(atmosphere)).toEqual({
    threadIds: ['t1'],
    counts: {openCount: 2, waitingOnUsCount: 1}
  })
})

test('a reply in a loaded thread keeps every row where it was', () => {
  const atmosphere = hearEvent(
    makeEvent('AddSupportMessagePayload', makeThread('t0', 'open', now)),
    {
      loadedThreads: [
        makeThread('t1', 'open', '2026-12-04T09:00:00.000Z'),
        makeThread('t0', 'open', yesterday)
      ]
    }
  )
  expect(readOpenInbox(atmosphere).threadIds).toEqual(['t1', 't0'])
})

test('a new thread while the Open list is not loaded changes nothing else', () => {
  const atmosphere = hearEvent(
    makeEvent('CreateSupportThreadPayload', makeThread('t2', 'open', now)),
    {
      filter: 'resolved'
    }
  )
  expect(readOpenInbox(atmosphere).threadIds).toEqual([])
  expect(atmosphere.getStore().getSource().get('t2')?.status).toBe('open')
})

test('an older thread on a page not loaded yet stays off the list', () => {
  const atmosphere = hearEvent(
    makeEvent('AddSupportMessagePayload', makeThread('t6', 'open', '2026-12-02T10:00:00.000Z')),
    {hasNextPage: true}
  )
  expect(readOpenInbox(atmosphere).threadIds).toEqual(['t1'])
})
