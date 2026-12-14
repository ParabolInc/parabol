import type {SetNotificationWayPayloadResolvers} from '../resolverTypes'

export type SetNotificationWayPayloadSource = {
  userId: string
}

const SetNotificationWayPayload: SetNotificationWayPayloadResolvers = {
  user: ({userId}, _args, {dataLoader}) => dataLoader.get('users').loadNonNull(userId)
}

export default SetNotificationWayPayload
