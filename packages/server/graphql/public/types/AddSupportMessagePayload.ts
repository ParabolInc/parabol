import {getUserId} from '../../../utils/authorization'
import type {AddSupportMessagePayloadResolvers} from '../resolverTypes'

export type AddSupportMessagePayloadSource = {threadId: number; messageId: number}

const AddSupportMessagePayload: AddSupportMessagePayloadResolvers = {
  thread: ({threadId}, _args, {dataLoader}) =>
    dataLoader.get('supportThreads').loadNonNull(threadId),
  message: ({messageId}, _args, {dataLoader}) =>
    dataLoader.get('supportMessages').loadNonNull(messageId),
  user: (_source, _args, {authToken, dataLoader}) =>
    dataLoader.get('users').loadNonNull(getUserId(authToken))
}

export default AddSupportMessagePayload
