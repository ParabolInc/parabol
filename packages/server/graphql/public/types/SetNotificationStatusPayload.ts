import getVisibleNotification from '../../../postgres/queries/getVisibleNotification'
import {getUserId} from '../../../utils/authorization'
import isValid from '../../isValid'
import type {SetNotificationStatusPayloadResolvers} from '../resolverTypes'

export type SetNotificationStatusPayloadSource = {
  notificationId: string | null
  changedNotificationIds: string[]
  userId: string
}

const SetNotificationStatusPayload: SetNotificationStatusPayloadResolvers = {
  notification: (source, _args, {authToken}) =>
    source.notificationId
      ? getVisibleNotification(source.notificationId, getUserId(authToken), authToken.tms)
      : null,
  notifications: async ({changedNotificationIds}, _args, {authToken, dataLoader}) => {
    const viewerId = getUserId(authToken)
    return (await dataLoader.get('notifications').loadMany(changedNotificationIds))
      .filter(isValid)
      .filter((notification) => notification.userId === viewerId)
  },
  user: ({userId}, _args, {dataLoader}) => dataLoader.get('users').loadNonNull(userId)
}

export default SetNotificationStatusPayload
