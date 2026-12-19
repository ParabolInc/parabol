import type {VotePollPayloadResolvers} from '../resolverTypes'

export type VotePollPayloadSource = {
  pollId: number
}

const VotePollPayload: VotePollPayloadResolvers = {
  poll: ({pollId}, _args, {dataLoader}) => {
    return dataLoader.get('polls').loadNonNull(pollId)
  }
}

export default VotePollPayload
