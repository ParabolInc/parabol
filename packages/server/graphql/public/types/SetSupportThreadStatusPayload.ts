import {getUserId} from '../../../utils/authorization'
import type {SetSupportThreadStatusPayloadResolvers} from '../resolverTypes'

export type SetSupportThreadStatusPayloadSource = {threadId: number}

const SetSupportThreadStatusPayload: SetSupportThreadStatusPayloadResolvers = {
  thread: ({threadId}, _args, {dataLoader}) =>
    dataLoader.get('supportThreads').loadNonNull(threadId),
  user: (_source, _args, {authToken, dataLoader}) =>
    dataLoader.get('users').loadNonNull(getUserId(authToken))
}

export default SetSupportThreadStatusPayload
