import isNotificationVisible from '../../../postgres/isNotificationVisible'
import {selectNotifications} from '../../../postgres/select'
import {getUserId} from '../../../utils/authorization'
import type {SetNotificationStatusPayloadResolvers} from '../resolverTypes'

export type SetNotificationStatusPayloadSource = {notificationId: string}

const SetNotificationStatusPayload: SetNotificationStatusPayloadResolvers = {
  notification: async (source, _args, {authToken}) => {
    const notification = await selectNotifications()
      .where('id', '=', source.notificationId)
      .where('userId', '=', getUserId(authToken))
      .where(isNotificationVisible(authToken.tms))
      .executeTakeFirst()
    return notification ?? null
  }
}

export default SetNotificationStatusPayload
