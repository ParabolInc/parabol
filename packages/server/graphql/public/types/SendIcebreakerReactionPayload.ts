import type {SendIcebreakerReactionPayloadResolvers} from '../resolverTypes'

export type SendIcebreakerReactionPayloadSource = {reactji: string; userId: string}

const SendIcebreakerReactionPayload: SendIcebreakerReactionPayloadResolvers = {
  user: ({userId}, _args, {dataLoader}) => dataLoader.get('users').loadNonNull(userId)
}

export default SendIcebreakerReactionPayload
