import type {CheckInReactionEnum, SendCheckInReactionPayloadResolvers} from '../resolverTypes'

export type SendCheckInReactionPayloadSource = {reaction: CheckInReactionEnum; userId: string}

const SendCheckInReactionPayload: SendCheckInReactionPayloadResolvers = {
  user: ({userId}, _args, {dataLoader}) => dataLoader.get('users').loadNonNull(userId)
}

export default SendCheckInReactionPayload
