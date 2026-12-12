import {useSyncExternalStore} from 'react'
import {getPendingMessages, subscribeToPendingMessages} from './supportSendQueue'

const useSupportSendQueue = (threadId: string) =>
  useSyncExternalStore(subscribeToPendingMessages, () => getPendingMessages(threadId))

export default useSupportSendQueue
