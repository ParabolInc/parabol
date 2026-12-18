import {GraphQLError} from 'graphql'
import {setIcebreakerRound} from '../../../utils/icebreakerRound'
import {loadIcebreaker, saveIcebreaker} from '../../mutations/helpers/changeIcebreakerQuestion'
import touchMeetingActivity from '../../mutations/helpers/touchMeetingActivity'
import type {MutationResolvers} from '../resolverTypes'

const restoreIcebreakerRound: MutationResolvers['restoreIcebreakerRound'] = async (
  _source,
  {meetingId, roundId},
  context
) => {
  const {
    meeting,
    phase: checkInPhase,
    round
  } = await loadIcebreaker(meetingId, roundId, context.dataLoader)
  const {replacedRound, skippedIcebreakerCardIds = [], stages} = checkInPhase
  if (!replacedRound) {
    throw new GraphQLError('The Icebreaker has no restart to undo', {
      extensions: {code: 'CONFLICT'}
    })
  }
  // RESOLUTION
  const {round: restoredRound, completedStageIds} = replacedRound
  const {cardId: undoneCardId} = round
  // nothing swapped away in this meeting is dealt again, including the question the undo replaces
  const skippedCardIds = new Set([
    ...skippedIcebreakerCardIds,
    ...(undoneCardId ? [undoneCardId] : [])
  ])
  if (restoredRound.cardId) skippedCardIds.delete(restoredRound.cardId)
  setIcebreakerRound(checkInPhase, restoredRound)
  checkInPhase.skippedIcebreakerCardIds = [...skippedCardIds]
  checkInPhase.replacedRound = null
  const finishedStageIds = new Set(completedStageIds)
  stages.forEach((stage) => {
    stage.isComplete = finishedStageIds.has(stage.id)
  })
  if (stages.some(({id}) => id === replacedRound.facilitatorStageId)) {
    meeting.facilitatorStageId = replacedRound.facilitatorStageId
  }
  const data = await saveIcebreaker(meeting, context)
  await touchMeetingActivity(context.dataLoader, meetingId)
  return data
}

export default restoreIcebreakerRound
