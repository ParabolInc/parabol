import {GraphQLError} from 'graphql'
import {type SqlBool, sql} from 'kysely'
import isNotificationInScope, {
  type NotificationScope
} from '../../../postgres/isNotificationInScope'
import isNotificationVisible from '../../../postgres/isNotificationVisible'
import {
  decodeNotificationListCursor,
  encodeNotificationListCursor,
  notificationCursorCreatedAt
} from '../../../postgres/queries/notificationListCursor'
import {selectNotifications} from '../../../postgres/select'
import {getUserId} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import type {UserResolvers} from '../resolverTypes'

const NOTIFICATION_LIST_MAX_FIRST = 500
const NOTIFICATION_LIST_MAX_FILTER_IDS = 100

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

const getNotificationScope = (
  teamIds: string[] | null | undefined,
  orgIds: string[] | null | undefined,
  pageIds: string[] | null | undefined
): NotificationScope | null => {
  const givenLists = [teamIds, orgIds, pageIds].filter((ids) => !!ids)
  if (givenLists.length > 1) {
    throw new GraphQLError('Filter by teamIds, orgIds or pageIds, not more than one', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  if (givenLists.some((ids) => ids.length > NOTIFICATION_LIST_MAX_FILTER_IDS)) {
    throw new GraphQLError(
      `teamIds, orgIds and pageIds take at most ${NOTIFICATION_LIST_MAX_FILTER_IDS} ids`,
      {extensions: {code: 'BAD_USER_INPUT'}}
    )
  }
  if ([teamIds, orgIds].some((ids) => ids?.some((id) => id.includes('\u0000')))) {
    throw new GraphQLError('An id contains an invalid character', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  if (teamIds) return {teamIds}
  if (orgIds) return {orgIds}
  if (pageIds) return {pageIds: pageIds.map((pageId) => CipherId.fromClient(pageId)[0])}
  return null
}

export const notificationList: NonNullable<UserResolvers['notificationList']> = async (
  _source,
  {first, after, teamIds, orgIds, pageIds, readAfter},
  {authToken}
) => {
  if (first < 1 || first > NOTIFICATION_LIST_MAX_FIRST) {
    throw new GraphQLError(`first must be between 1 and ${NOTIFICATION_LIST_MAX_FIRST}`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const afterCursor = decodeAfter(after)
  const scope = getNotificationScope(teamIds, orgIds, pageIds)
  const rowsPlusOne = await selectNotifications()
    .where('userId', '=', getUserId(authToken))
    .where(isNotificationVisible(authToken.tms))
    .$if(!!scope, (qb) => qb.where(isNotificationInScope(scope!)))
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
