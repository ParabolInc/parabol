import getVisibleNotification from '../../../postgres/queries/getVisibleNotification'
import {getUserId} from '../../../utils/authorization'
import type {SetNotificationStatusPayloadResolvers} from '../resolverTypes'

export type SetNotificationStatusPayloadSource = {notificationId: string}

const SetNotificationStatusPayload: SetNotificationStatusPayloadResolvers = {
  notification: (source, _args, {authToken}) =>
    getVisibleNotification(source.notificationId, getUserId(authToken), authToken.tms)
}

export default SetNotificationStatusPayload
