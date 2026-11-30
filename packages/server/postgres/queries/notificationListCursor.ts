import {sql} from 'kysely'

const CREATED_AT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/
const MAX_ID_LENGTH = 100

export const notificationCursorCreatedAt = sql<string>`to_char("Notification"."createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`

export const encodeNotificationListCursor = (createdAt: string, id: string) =>
  btoa(JSON.stringify({createdAt, id}))

const isRealTime = (createdAt: string) => {
  const time = new Date(createdAt)
  return time.getUTCFullYear() >= 1 && time.toISOString().slice(0, 23) === createdAt.slice(0, 23)
}

export const decodeNotificationListCursor = (cursor: string) => {
  try {
    const {createdAt, id} = JSON.parse(atob(cursor))
    if (typeof createdAt !== 'string' || !CREATED_AT_PATTERN.test(createdAt)) return null
    if (!isRealTime(createdAt)) return null
    if (typeof id !== 'string' || id.length < 1 || id.length > MAX_ID_LENGTH) return null
    if (id.includes('\u0000')) return null
    return {createdAt, id}
  } catch {
    return null
  }
}
