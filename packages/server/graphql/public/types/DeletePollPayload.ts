import type {DeletePollPayloadResolvers} from '../resolverTypes'

export type DeletePollPayloadSource = {
  pollId: number
}

const DeletePollPayload: DeletePollPayloadResolvers = {
  poll: ({pollId}, _args, {dataLoader}) => {
    return dataLoader.get('polls').loadNonNull(pollId)
  }
}

export default DeletePollPayload
