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
