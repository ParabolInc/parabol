import type {RecordProxy, RecordSourceSelectorProxy} from 'relay-runtime'
import addNodeToArray from '../../utils/relay/addNodeToArray'

const putSupportThreadInViewerList = (
  thread: RecordProxy | null | undefined,
  store: RecordSourceSelectorProxy
) => {
  const viewer = store.getRoot().getLinkedRecord('viewer')
  if (!viewer?.getLinkedRecords('supportThreads')) return
  addNodeToArray(thread, viewer, 'supportThreads', 'lastMessageAt', {descending: true})
}

export default putSupportThreadInViewerList
