import type {SetSupportTypingPayloadResolvers} from '../resolverTypes'

export type SetSupportTypingPayloadSource = {threadId: number}

const SetSupportTypingPayload: SetSupportTypingPayloadResolvers = {
  thread: ({threadId}, _args, {dataLoader}) =>
    dataLoader.get('supportThreads').loadNonNull(threadId)
}

export default SetSupportTypingPayload
