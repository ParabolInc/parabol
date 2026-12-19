import {CipherId} from '../../../utils/CipherId'
import type {CreatePollPayloadResolvers} from '../resolverTypes'

export type CreatePollPayloadSource = {
  pollId: number
}

const CreatePollPayload: CreatePollPayloadResolvers = {
  pollId: ({pollId}) => CipherId.toClient(pollId, 'poll'),
  poll: ({pollId}, _args, {dataLoader}) => {
    return dataLoader.get('polls').loadNonNull(pollId)
  }
}

export default CreatePollPayload
