import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import isNotificationVisible from '../../../postgres/isNotificationVisible'
import {getUserId} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const MAX_NOTIFICATION_IDS = 500

const badUserInput = (message: string) =>
  new GraphQLError(message, {extensions: {code: 'BAD_USER_INPUT'}})

const setNotificationStatus: MutationResolvers['setNotificationStatus'] = async (
  _source,
  {notificationId, notificationIds, before, status},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)

  const selectorCount = [notificationId, notificationIds, before].filter(
    (selector) => selector != null
  ).length
  if (selectorCount !== 1) {
    throw badUserInput('Give exactly one of notificationId, notificationIds and before')
  }
  if (before != null && status !== 'READ') {
    throw badUserInput('before only marks notifications read')
  }
  if (notificationIds && notificationIds.length > MAX_NOTIFICATION_IDS) {
    throw badUserInput(`Give at most ${MAX_NOTIFICATION_IDS} notificationIds`)
  }
  if (notificationIds?.some((id) => id.includes('\u0000'))) {
    throw badUserInput('An id contains an invalid character')
  }

  const changedNotificationIds =
    notificationIds?.length === 0
      ? []
      : (
          await getKysely()
            .updateTable('Notification')
            .set({status})
            .where('userId', '=', viewerId)
            .where(isNotificationVisible(authToken.tms))
            .where((eb) =>
              status === 'READ' ? eb('status', '=', 'UNREAD') : eb('status', '<>', status)
            )
            .$if(notificationId != null, (qb) => qb.where('id', '=', notificationId!))
            .$if(notificationIds != null, (qb) => qb.where('id', 'in', notificationIds!))
            .$if(before != null, (qb) => qb.where('createdAt', '<', before!))
            .returning('id')
            .execute()
        ).map(({id}) => id)
  dataLoader.clearAll('notifications')

  const data = {notificationId: notificationId ?? null, changedNotificationIds, userId: viewerId}
  if (changedNotificationIds.length > 0) {
    const operationId = dataLoader.share()
    publish(SubscriptionChannel.NOTIFICATION, viewerId, 'SetNotificationStatusPayload', data, {
      mutatorId,
      operationId
    })
  }
  return data
}

export default setNotificationStatus
