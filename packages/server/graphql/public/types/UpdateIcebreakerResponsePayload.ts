import {GraphQLError} from 'graphql'
import getPhase from '../../../utils/getPhase'
import {augmentDBStage} from '../../resolvers'
import type {UpdateIcebreakerResponsePayloadResolvers} from '../resolverTypes'

export type UpdateIcebreakerResponsePayloadSource = {meetingId: string; stageId: string}

const UpdateIcebreakerResponsePayload: UpdateIcebreakerResponsePayloadResolvers = {
  stage: async ({meetingId, stageId}, _args, {dataLoader}) => {
    const {phases, teamId} = await dataLoader.get('newMeetings').loadNonNull(meetingId)
    const stage = getPhase(phases, 'checkin')?.stages.find(({id}) => id === stageId)
    if (!stage) {
      throw new GraphQLError('The answer’s Icebreaker turn is gone', {
        extensions: {code: 'INTERNAL_SERVER_ERROR'}
      })
    }
    return augmentDBStage(stage, meetingId, 'checkin', teamId)
  }
}

export default UpdateIcebreakerResponsePayload
