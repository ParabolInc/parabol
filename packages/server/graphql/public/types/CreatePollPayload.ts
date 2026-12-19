import type {CreatePollPayloadResolvers} from '../resolverTypes'

export type CreatePollPayloadSource = {
  pollId: number
}

const CreatePollPayload: CreatePollPayloadResolvers = {
  poll: ({pollId}, _args, {dataLoader}) => {
    return dataLoader.get('polls').loadNonNull(pollId)
  }
}

export default CreatePollPayload
