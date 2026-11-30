import {sql} from 'kysely'
import {z} from 'zod'

const MAX_ID_LENGTH = 100

const notificationListCursorSchema = z.object({
  createdAt: z.iso.datetime({precision: 6}).refine((createdAt) => !createdAt.startsWith('0000-')),
  id: z
    .string()
    .min(1)
    .max(MAX_ID_LENGTH)
    .refine((id) => !id.includes('\u0000'))
})

export const notificationCursorCreatedAt = sql<string>`to_char("Notification"."createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`

export const encodeNotificationListCursor = (createdAt: string, id: string) =>
  btoa(JSON.stringify({createdAt, id}))

export const decodeNotificationListCursor = (cursor: string) => {
  try {
    const parsedCursor = notificationListCursorSchema.safeParse(JSON.parse(atob(cursor)))
    return parsedCursor.success ? parsedCursor.data : null
  } catch {
    return null
  }
}
