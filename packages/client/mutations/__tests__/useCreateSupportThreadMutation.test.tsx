import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  ConnectionHandler,
  commitLocalUpdate,
  createOperationDescriptor,
  Environment,
  Network,
  RecordSource,
  type RequestParameters,
  Store,
  type Variables
} from 'relay-runtime'
import supportInboxPageQuery from '../../__generated__/SupportInboxPageQuery.graphql'
import useCreateSupportThreadMutation from '../useCreateSupportThreadMutation'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../__generated__/useCreateSupportThreadMutation.graphql').default
}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: jest.fn()}})
}))

const oldThreadId = 'supportThread:old'
const newThreadId = 'supportThread:new'
const yesterday = '2026-11-29T14:40:00.000Z'
const now = '2026-11-30T14:40:00.000Z'

const makeThread = (id: string, lastMessageAt: string) => ({
  __typename: 'SupportThread',
  id,
  subject: 'Billing',
  status: 'open',
  threadStatus: 'open',
  isStaffStarted: id === newThreadId,
  lastMessageAt,
  resolvedAt: null,
  resolvedBy: null,
  unreadCount: 0,
  isStaffOnline: false,
  organization: {id: 'org1', name: 'Acme', picture: null, tier: 'starter', billingTier: 'starter'},
  startedBy: {name: 'Maya'},
  lastMessage: {
    id: `${id}:message`,
    author: {userId: null, name: 'Maya', isStaff: id === newThreadId},
    plaintextContent: 'Billing'
  }
})

const inboxPage = {
  viewer: {
    id: 'viewer',
    supportInbox: {
      threads: {
        edges: [{cursor: yesterday, node: makeThread(oldThreadId, yesterday)}],
        pageInfo: {endCursor: yesterday, hasNextPage: false}
      },
      openCount: 1,
      waitingOnUsCount: 0
    }
  }
}

const createdThread = {
  createSupportThread: {
    thread: {...makeThread(newThreadId, now), members: [], typingAuthors: [], messages: []},
    user: {
      id: 'viewer',
      unreadNotificationCount: 0,
      supportInbox: {openCount: 2, waitingOnUsCount: 0}
    }
  }
}

const customerThreadId = 'supportThread:customer'
const customerCreatedThread = {
  createSupportThread: {
    thread: {...makeThread(customerThreadId, now), members: [], typingAuthors: [], messages: []},
    user: {id: 'viewer', unreadNotificationCount: 4, supportInbox: null}
  }
}

const createViewerWithThreadList = (
  response: typeof createdThread | typeof customerCreatedThread
) => {
  const environment = new Environment({
    network: Network.create(async () => ({data: response})),
    store: new Store(new RecordSource())
  })
  commitLocalUpdate(environment, (store) => {
    const viewer = store.create('viewer', 'User')
    viewer.setValue('viewer', 'id')
    viewer.setValue(3, 'unreadNotificationCount')
    const oldThread = store.create(oldThreadId, 'SupportThread')
    viewer.setLinkedRecords([oldThread], 'supportThreads')
    store.getRoot().setLinkedRecord(viewer, 'viewer')
  })
  return environment
}

const viewerThreadIds = (environment: Environment) => {
  const threadIds: string[] = []
  commitLocalUpdate(environment, (store) => {
    store
      .getRoot()
      .getLinkedRecord('viewer')
      ?.getLinkedRecords('supportThreads')
      ?.forEach((thread) => {
        if (thread) threadIds.push(thread.getDataID())
      })
  })
  return threadIds
}

const edgeIds = (environment: Environment, filters: {filter: string; search: string | null}) => {
  const nodeIds: string[] = []
  commitLocalUpdate(environment, (store) => {
    const inbox = store.getRoot().getLinkedRecord('viewer')?.getLinkedRecord('supportInbox')
    const connection =
      inbox && ConnectionHandler.getConnection(inbox, 'SupportInboxList_threads', filters)
    connection?.getLinkedRecords('edges')?.forEach((edge) => {
      const node = edge?.getLinkedRecord('node')
      if (node) nodeIds.push(node.getDataID())
    })
  })
  return nodeIds
}

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

test('a new thread joins the top of the open, unsearched inbox, and only that one', async () => {
  const fetchFn = jest.fn(async (_request: RequestParameters, _variables: Variables) => ({
    data: createdThread
  }))
  const environment = new Environment({
    network: Network.create(fetchFn),
    store: new Store(new RecordSource())
  })
  environment.commitPayload(
    createOperationDescriptor(supportInboxPageQuery, {filter: 'open', search: null, first: 25}),
    inboxPage
  )
  environment.commitPayload(
    createOperationDescriptor(supportInboxPageQuery, {filter: 'open', search: 'acme', first: 25}),
    inboxPage
  )
  let execute: ReturnType<typeof useCreateSupportThreadMutation>[0] | undefined
  const Probe = () => {
    ;[execute] = useCreateSupportThreadMutation()
    return null
  }
  act(() =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <Probe />
      </RelayEnvironmentProvider>
    )
  )

  await act(async () => {
    execute!({variables: {orgId: 'org1', content: '{}', isStaffStarted: true}})
  })

  expect(edgeIds(environment, {filter: 'open', search: null})).toEqual([newThreadId, oldThreadId])
  expect(edgeIds(environment, {filter: 'open', search: 'acme'})).toEqual([oldThreadId])
  expect(fetchFn.mock.calls[0]![1]).toEqual({orgId: 'org1', content: '{}', isStaffStarted: true})
})

const renderCreateProbe = (environment: Environment) => {
  let execute: ReturnType<typeof useCreateSupportThreadMutation>[0] | undefined
  const Probe = () => {
    ;[execute] = useCreateSupportThreadMutation()
    return null
  }
  act(() =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <Probe />
      </RelayEnvironmentProvider>
    )
  )
  return execute!
}

test('creating a thread adds it to viewer.supportThreads and stores the count', async () => {
  const environment = createViewerWithThreadList(customerCreatedThread)
  const execute = renderCreateProbe(environment)

  await act(async () => {
    execute({variables: {orgId: 'org1', content: '{}'}})
  })

  expect(viewerThreadIds(environment)).toEqual([oldThreadId, customerThreadId])
  expect(environment.getStore().getSource().get('viewer')?.unreadNotificationCount).toBe(4)
})

test('a staff-started create leaves viewer.supportThreads alone', async () => {
  const environment = createViewerWithThreadList(createdThread)
  const execute = renderCreateProbe(environment)

  await act(async () => {
    execute({variables: {orgId: 'org1', content: '{}', isStaffStarted: true}})
  })

  expect(viewerThreadIds(environment)).toEqual([oldThreadId])
})
