import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import getRedis from '../utils/getRedis'
import publishSupportTypingChange from './publishSupportTypingChange'
import setSupportTypingState, {getSupportTypingSocketKey} from './setSupportTypingState'

export default async function stopSupportTyping(userId: string, socketId: string): Promise<void> {
  const typingThreadIds = await getRedis().smembers(getSupportTypingSocketKey(socketId))
  if (typingThreadIds.length === 0) return
  const dataLoader = getNewDataLoader('stopSupportTyping')
  try {
    await Promise.all(
      typingThreadIds.map(async (typingThreadId) => {
        const threadId = Number(typingThreadId)
        const typingChange = await setSupportTypingState(threadId, userId, socketId, null)
        await publishSupportTypingChange(threadId, typingChange, dataLoader, {})
      })
    )
  } finally {
    dataLoader.dispose()
  }
}
