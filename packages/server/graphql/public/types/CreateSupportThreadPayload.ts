import {getUserId} from '../../../utils/authorization'
import type {CreateSupportThreadPayloadResolvers} from '../resolverTypes'

export type CreateSupportThreadPayloadSource = {threadId: number}

const CreateSupportThreadPayload: CreateSupportThreadPayloadResolvers = {
  thread: ({threadId}, _args, {dataLoader}) =>
    dataLoader.get('supportThreads').loadNonNull(threadId),
  user: (_source, _args, {authToken, dataLoader}) =>
    dataLoader.get('users').loadNonNull(getUserId(authToken))
}

export default CreateSupportThreadPayload
