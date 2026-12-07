import {GraphQLError} from 'graphql'
import {containsPattern} from '../../../postgres/containsPattern'
import isNotificationVisible from '../../../postgres/isNotificationVisible'
import {selectPages} from '../../../postgres/select'
import {getUserId} from '../../../utils/authorization'
import type {UserResolvers} from '../resolverTypes'

const NOTIFICATION_PAGES_MAX_FIRST = 50
const NOTIFICATION_PAGES_MAX_SEARCH_LENGTH = 200

export const notificationPages: NonNullable<UserResolvers['notificationPages']> = async (
  _source,
  {search, first},
  {authToken}
) => {
  if (first < 1 || first > NOTIFICATION_PAGES_MAX_FIRST) {
    throw new GraphQLError(`first must be between 1 and ${NOTIFICATION_PAGES_MAX_FIRST}`, {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const searchText = (search ?? '').replaceAll('\u0000', '').trim()
  if (searchText.length > NOTIFICATION_PAGES_MAX_SEARCH_LENGTH) {
    throw new GraphQLError(
      `search takes at most ${NOTIFICATION_PAGES_MAX_SEARCH_LENGTH} characters`,
      {extensions: {code: 'BAD_USER_INPUT'}}
    )
  }
  return selectPages()
    .innerJoin(
      (eb) =>
        eb
          .selectFrom('Notification')
          .select((notificationEb) => [
            'Notification.pageId',
            notificationEb.fn.max('Notification.createdAt').as('lastNotifiedAt')
          ])
          .where('Notification.userId', '=', getUserId(authToken))
          .where('Notification.pageId', 'is not', null)
          .where(isNotificationVisible(authToken.tms))
          .groupBy('Notification.pageId')
          .as('notifiedPages'),
      (join) => join.onRef('notifiedPages.pageId', '=', 'Page.id')
    )
    .$if(!!searchText, (qb) =>
      qb.where('title', 'ilike', containsPattern(searchText)).where('isSyncedBlock', '=', false)
    )
    .orderBy('notifiedPages.lastNotifiedAt', 'desc')
    .orderBy('Page.id', 'desc')
    .limit(first)
    .execute()
}
