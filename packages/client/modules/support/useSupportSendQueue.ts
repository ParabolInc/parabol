import {useMemo, useSyncExternalStore} from 'react'
import {getPendingMessages, subscribeToPendingMessages} from './supportSendQueue'

const useSupportSendQueue = (threadId: string, canSeeInternalNotes: boolean) => {
  const pendingMessages = useSyncExternalStore(subscribeToPendingMessages, () =>
    getPendingMessages(threadId)
  )
  return useMemo(
    () =>
      canSeeInternalNotes ? pendingMessages : pendingMessages.filter(({isInternal}) => !isInternal),
    [pendingMessages, canSeeInternalNotes]
  )
}

export default useSupportSendQueue
