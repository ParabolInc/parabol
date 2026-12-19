import {GraphQLError} from 'graphql'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import type {CheckInPhase, NewMeetingPhase} from '../../../postgres/types/NewMeetingPhase'
import {getUserId} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import touchMeetingActivity from '../../mutations/helpers/touchMeetingActivity'
import type {MutationResolvers} from '../resolverTypes'

const isCheckInPhase = (phase: NewMeetingPhase): phase is CheckInPhase =>
  phase.phaseType === 'checkin'

// a reaction is a broadcast and nothing more: it floats across each screen in the meeting and is gone
const sendIcebreakerReaction: MutationResolvers['sendIcebreakerReaction'] = async (
  _source,
  {meetingId, reactji},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  // the emoji data is megabytes of heap once parsed, so the first reaction evaluates it instead of every server's startup
  const {default: emojiIds} = await import(/* webpackMode: "eager" */ '../../../utils/emojiIds')
  if (!emojiIds.includes(reactji)) {
    throw new GraphQLError('That isn’t an emoji the picker offers', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const meeting = await dataLoader.get('newMeetings').load(meetingId)
  if (!meeting) {
    throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
  }
  if (meeting.endedAt) {
    throw new GraphQLError('The meeting has ended', {extensions: {code: 'CONFLICT'}})
  }
  const speakerStage = meeting.phases
    .find(isCheckInPhase)
    ?.stages.find(({id}) => id === meeting.facilitatorStageId)
  if (!speakerStage) {
    throw new GraphQLError('Nobody has the floor in the Icebreaker', {
      extensions: {code: 'CONFLICT'}
    })
  }
  if (TeamMemberId.split(speakerStage.teamMemberId).userId === viewerId) {
    throw new GraphQLError('You can’t react to your own turn', {
      extensions: {code: 'FORBIDDEN'}
    })
  }
  await touchMeetingActivity(dataLoader, meetingId)
  const data = {reactji, userId: viewerId}
  publish(SubscriptionChannel.MEETING, meetingId, 'SendIcebreakerReactionPayload', data, {
    mutatorId,
    operationId: dataLoader.share()
  })
  return data
}

export default sendIcebreakerReaction
