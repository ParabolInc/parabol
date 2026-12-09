import {commitLocalUpdate, Environment, Network, RecordSource, Store} from 'relay-runtime'
import putSupportThreadInViewerList from '../putSupportThreadInViewerList'

const viewerId = 'user1'
const supportThreadId = 'supportThread:a1'

test("putSupportThreadInViewerList does nothing when the list isn't loaded", () => {
  const environment = new Environment({
    network: Network.create(() => ({data: {}})),
    store: new Store(new RecordSource())
  })
  commitLocalUpdate(environment, (store) => {
    const viewer = store.create(viewerId, 'User')
    store.getRoot().setLinkedRecord(viewer, 'viewer')
    const thread = store.create(supportThreadId, 'SupportThread')
    putSupportThreadInViewerList(thread, store)
  })

  expect(environment.getStore().getSource().get(viewerId)).not.toHaveProperty('supportThreads')
})

test('putSupportThreadInViewerList keeps the list newest message first', () => {
  const environment = new Environment({
    network: Network.create(() => ({data: {}})),
    store: new Store(new RecordSource())
  })
  const newerThreadId = 'supportThread:newer'
  const olderThreadId = 'supportThread:older'
  commitLocalUpdate(environment, (store) => {
    const viewer = store.create(viewerId, 'User')
    store.getRoot().setLinkedRecord(viewer, 'viewer')
    const newerThread = store.create(newerThreadId, 'SupportThread')
    newerThread.setValue('2026-12-09T10:00:00.000', 'lastMessageAt')
    const olderThread = store.create(olderThreadId, 'SupportThread')
    olderThread.setValue('2026-12-09T08:00:00.000', 'lastMessageAt')
    viewer.setLinkedRecords([newerThread, olderThread], 'supportThreads')
    const thread = store.create(supportThreadId, 'SupportThread')
    thread.setValue('2026-12-09T09:00:00.000', 'lastMessageAt')
    putSupportThreadInViewerList(thread, store)
  })

  const viewerThreads = environment.getStore().getSource().get(viewerId)?.supportThreads as {
    __refs: string[]
  }
  expect(viewerThreads.__refs).toEqual([newerThreadId, supportThreadId, olderThreadId])
})
