import type AuthToken from '../database/types/AuthToken'
import {getUserId, isSuperUser} from '../utils/authorization'
import publishSupportStaffPresence from './publishSupportStaffPresence'
import stopSupportTyping from './stopSupportTyping'

type SupportSocketEvent = 'firstConnect' | 'close' | 'lastClose'

export default async function handleSupportSocketEvent(
  event: SupportSocketEvent,
  authToken: AuthToken,
  socketId: string
): Promise<void> {
  if (process.env.SUPPORT_CHAT_ENABLED !== 'true') return
  const userId = getUserId(authToken)
  if (event === 'close') {
    await stopSupportTyping(userId, socketId)
  } else if (isSuperUser(authToken)) {
    await publishSupportStaffPresence(userId, event === 'firstConnect')
  }
}
