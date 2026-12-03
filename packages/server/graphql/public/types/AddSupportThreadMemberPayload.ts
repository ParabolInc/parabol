import {getUserId} from '../../../utils/authorization'
import type {AddSupportThreadMemberPayloadResolvers} from '../resolverTypes'

export type AddSupportThreadMemberPayloadSource = {threadId: number}

const AddSupportThreadMemberPayload: AddSupportThreadMemberPayloadResolvers = {
  thread: ({threadId}, _args, {dataLoader}) =>
    dataLoader.get('supportThreads').loadNonNull(threadId),
  user: (_source, _args, {authToken, dataLoader}) =>
    dataLoader.get('users').loadNonNull(getUserId(authToken))
}

export default AddSupportThreadMemberPayload
