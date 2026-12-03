import {getUserId} from '../../../utils/authorization'
import type {SetSupportThreadSeenPayloadResolvers} from '../resolverTypes'

export type SetSupportThreadSeenPayloadSource = {threadId: number}

const SetSupportThreadSeenPayload: SetSupportThreadSeenPayloadResolvers = {
  thread: ({threadId}, _args, {dataLoader}) =>
    dataLoader.get('supportThreads').loadNonNull(threadId),
  user: (_source, _args, {authToken, dataLoader}) =>
    dataLoader.get('users').loadNonNull(getUserId(authToken))
}

export default SetSupportThreadSeenPayload
