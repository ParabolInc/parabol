import type {RecordProxy, RecordSourceSelectorProxy} from 'relay-runtime'

const putSupportThreadInViewerList = (
  thread: RecordProxy | null | undefined,
  store: RecordSourceSelectorProxy
) => {
  if (!thread) return
  const viewer = store.getRoot().getLinkedRecord('viewer')
  const viewerThreads = viewer?.getLinkedRecords('supportThreads')
  if (!viewer || !viewerThreads) return
  const threadId = thread.getDataID()
  if (viewerThreads.some((viewerThread) => viewerThread?.getDataID() === threadId)) return
  viewer.setLinkedRecords([...viewerThreads, thread], 'supportThreads')
}

export default putSupportThreadInViewerList
