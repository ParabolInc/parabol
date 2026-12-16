import type {NotificationBurst} from './groupNotificationBursts'

interface KeyedRow {
  id: string
  burst: NotificationBurst | null
}

const getNotificationRowKey = ({id, burst}: KeyedRow) => burst?.notificationIds.at(-1) ?? id

export default getNotificationRowKey
