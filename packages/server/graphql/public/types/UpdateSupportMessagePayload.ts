import type {UpdateSupportMessagePayloadResolvers} from '../resolverTypes'

export type UpdateSupportMessagePayloadSource = {threadId: number; messageId: number}

const UpdateSupportMessagePayload: UpdateSupportMessagePayloadResolvers = {
  thread: ({threadId}, _args, {dataLoader}) =>
    dataLoader.get('supportThreads').loadNonNull(threadId),
  message: ({messageId}, _args, {dataLoader}) =>
    dataLoader.get('supportMessages').loadNonNull(messageId)
}

export default UpdateSupportMessagePayload
