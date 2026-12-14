import type {RemovePushSubscriptionPayloadResolvers} from '../resolverTypes'

export type RemovePushSubscriptionPayloadSource = {
  userId: string
}

const RemovePushSubscriptionPayload: RemovePushSubscriptionPayloadResolvers = {
  user: ({userId}, _args, {dataLoader}) => dataLoader.get('users').loadNonNull(userId)
}

export default RemovePushSubscriptionPayload
