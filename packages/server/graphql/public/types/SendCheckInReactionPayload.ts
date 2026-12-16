import type {SendCheckInReactionPayloadResolvers} from '../resolverTypes'

export type SendCheckInReactionPayloadSource = {reactji: string; userId: string}

const SendCheckInReactionPayload: SendCheckInReactionPayloadResolvers = {
  user: ({userId}, _args, {dataLoader}) => dataLoader.get('users').loadNonNull(userId)
}

export default SendCheckInReactionPayload
