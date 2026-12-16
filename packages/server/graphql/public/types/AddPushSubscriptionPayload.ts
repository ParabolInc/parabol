import type {AddPushSubscriptionPayloadResolvers} from '../resolverTypes'

export type AddPushSubscriptionPayloadSource = {
  userId: string
}

const AddPushSubscriptionPayload: AddPushSubscriptionPayloadResolvers = {
  user: ({userId}, _args, {dataLoader}) => dataLoader.get('users').loadNonNull(userId)
}

export default AddPushSubscriptionPayload
