import type {SetNotificationChannelPayloadResolvers} from '../resolverTypes'

export type SetNotificationChannelPayloadSource = {
  userId: string
}

const SetNotificationChannelPayload: SetNotificationChannelPayloadResolvers = {
  user: ({userId}, _args, {dataLoader}) => dataLoader.get('users').loadNonNull(userId)
}

export default SetNotificationChannelPayload
