import {ConnectionHandler, type RecordProxy, type RecordSourceSelectorProxy} from 'relay-runtime'
import safePutNodeInConn from './safePutNodeInConn'

const putSupportThreadInOpenInbox = (
  thread: RecordProxy | null | undefined,
  store: RecordSourceSelectorProxy
) => {
  if (!thread || thread.getValue('status') !== 'open') return
  const inbox = store.getRoot().getLinkedRecord('viewer')?.getLinkedRecord('supportInbox')
  if (!inbox) return
  const openThreads = ConnectionHandler.getConnection(inbox, 'SupportInboxList_threads', {
    filter: 'open',
    search: null
  })
  const lastRowMessageAt = openThreads
    ?.getLinkedRecords('edges')
    ?.at(-1)
    ?.getLinkedRecord('node')
    ?.getValue('lastMessageAt') as string | undefined
  const isOnLaterPage =
    openThreads?.getLinkedRecord('pageInfo')?.getValue('hasNextPage') === true &&
    !!lastRowMessageAt &&
    (thread.getValue('lastMessageAt') as string) < lastRowMessageAt
  if (isOnLaterPage) return
  safePutNodeInConn(openThreads, thread, store, 'lastMessageAt')
}

export default putSupportThreadInOpenInbox
