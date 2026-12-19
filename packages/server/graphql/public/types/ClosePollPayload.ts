import type {ClosePollPayloadResolvers} from '../resolverTypes'

export type ClosePollPayloadSource = {
  pollId: number
}

const ClosePollPayload: ClosePollPayloadResolvers = {
  poll: ({pollId}, _args, {dataLoader}) => {
    return dataLoader.get('polls').loadNonNull(pollId)
  }
}

export default ClosePollPayload
