import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import isNotificationInScope, {toNotificationScope} from '../../../postgres/isNotificationInScope'
import isNotificationVisible from '../../../postgres/isNotificationVisible'
import {
  decodeKeysetCursor,
  encodeKeysetCursor,
  isBeforeKeyset,
  keysetCreatedAt,
  keysetId
} from '../../../postgres/queries/keysetCursor'
import {selectNotifications} from '../../../postgres/select'
import {getUserId} from '../../../utils/authorization'
import type {UserResolvers} from '../resolverTypes'

const NOTIFICATION_LIST_MAX_FIRST = 500

const decodeAfter = (after: string | null | undefined) => {
  if (after === null || after === undefined) return null
  const afterCursor = decodeKeysetCursor(after)
  if (!afterCursor) {
    throw new GraphQLError('after must be an endCursor from notificationList', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  return afterCursor
}

export const notificationList: NonNullable<UserResolvers['notificationList']> = async (
  _source,
  {first, after, scope: scopeInput, readAfter},
  {authToken}
) => {
  if (first < 1 || first > NOTIFICATION_LIST_MAX_FIRST) {
    throw new GraphQLError(`first must be between 1 and ${NOTIFICATION_LIST_MAX_FIRST}`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const afterCursor = decodeAfter(after)
  const scope = toNotificationScope(scopeInput)
  if (scope && 'supportThreads' in scope) {
    throw new GraphQLError('scope.supportThreads applies to history only', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const rowsPlusOne = await selectNotifications()
    .where('userId', '=', getUserId(authToken))
    .where(isNotificationVisible(authToken.tms))
    .$if(!!scope, (qb) => qb.where(isNotificationInScope(scope!)))
    .$if(!!readAfter, (qb) =>
      qb.where((eb) => eb.or([eb('status', '=', 'UNREAD'), eb('createdAt', '>', readAfter!)]))
    )
    .$if(!!afterCursor, (qb) =>
      qb.where(
        isBeforeKeyset(sql.ref('Notification.createdAt'), sql.ref('Notification.id'), afterCursor!)
      )
    )
    .select(keysetCreatedAt(sql.ref('Notification.createdAt')).as('cursorCreatedAt'))
    .orderBy('createdAt', 'desc')
    .orderBy(keysetId(sql.ref('Notification.id')), 'desc')
    .limit(first + 1)
    .execute()
  const edges = rowsPlusOne.slice(0, first).map((row) => ({
    node: row,
    cursor: encodeKeysetCursor(row.cursorCreatedAt, row.id)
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
