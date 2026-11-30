import {GraphQLError} from 'graphql'
import {type SqlBool, sql} from 'kysely'
import isNotificationVisible from '../../../postgres/isNotificationVisible'
import {
  decodeNotificationListCursor,
  encodeNotificationListCursor,
  notificationCursorCreatedAt
} from '../../../postgres/queries/notificationListCursor'
import {selectNotifications} from '../../../postgres/select'
import {getUserId} from '../../../utils/authorization'
import type {UserResolvers} from '../resolverTypes'

export const NOTIFICATION_LIST_MAX_FIRST = 500

const decodeAfter = (after: string | null | undefined) => {
  if (after === null || after === undefined) return null
  const afterCursor = decodeNotificationListCursor(after)
  if (!afterCursor) {
    throw new GraphQLError('after must be an endCursor from notificationList', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  return afterCursor
}

export const notificationList: NonNullable<UserResolvers['notificationList']> = async (
  _source,
  {first, after, readAfter},
  {authToken}
) => {
  if (first < 1 || first > NOTIFICATION_LIST_MAX_FIRST) {
    throw new GraphQLError(`first must be between 1 and ${NOTIFICATION_LIST_MAX_FIRST}`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const afterCursor = decodeAfter(after)
  const rowsPlusOne = await selectNotifications()
    .where('userId', '=', getUserId(authToken))
    .where(isNotificationVisible(authToken.tms))
    .$if(!!readAfter, (qb) =>
      qb.where((eb) => eb.or([eb('status', '=', 'UNREAD'), eb('createdAt', '>', readAfter!)]))
    )
    .$if(!!afterCursor, (qb) =>
      qb.where(
        sql<SqlBool>`("Notification"."createdAt", "Notification"."id" COLLATE "C") < (${afterCursor!.createdAt}::timestamptz, ${afterCursor!.id})`
      )
    )
    .select(notificationCursorCreatedAt.as('cursorCreatedAt'))
    .orderBy('createdAt', 'desc')
    .orderBy(sql`"Notification"."id" COLLATE "C"`, 'desc')
    .limit(first + 1)
    .execute()
  const edges = rowsPlusOne.slice(0, first).map((row) => ({
    node: row,
    cursor: encodeNotificationListCursor(row.cursorCreatedAt, row.id)
  }))
  return {
    edges,
    pageInfo: {
      hasNextPage: rowsPlusOne.length > first,
      hasPreviousPage: false,
      startCursor: edges.at(0)?.cursor ?? null,
      endCursor: edges.at(-1)?.cursor ?? null
    }
  }
}
