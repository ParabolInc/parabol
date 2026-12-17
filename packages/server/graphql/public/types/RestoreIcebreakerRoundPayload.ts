import type {RestoreIcebreakerRoundPayloadResolvers} from '../resolverTypes'

export type RestoreIcebreakerRoundPayloadSource = {meetingId: string}

const RestoreIcebreakerRoundPayload: RestoreIcebreakerRoundPayloadResolvers = {
  meeting: (source, _args, {dataLoader}) => {
    return dataLoader.get('newMeetings').loadNonNull(source.meetingId)
  }
}

export default RestoreIcebreakerRoundPayload
