import {isSameIcebreakerQuestion} from '../../../utils/dealIcebreakerCard'
import {
  dealQuestion,
  loadIcebreaker,
  replaceIcebreakerQuestion,
  saveIcebreaker
} from '../../mutations/helpers/changeIcebreakerQuestion'
import type {MutationResolvers} from '../resolverTypes'

const updateNewCheckInQuestion: MutationResolvers['updateNewCheckInQuestion'] = async (
  _source,
  {meetingId, roundId, checkInQuestion},
  context
) => {
  const state = await loadIcebreaker(meetingId, roundId, context.dataLoader)
  const {meeting, phase, round} = state
  // Formatting changes and blur events keep the current round and its answers.
  if (checkInQuestion && isSameIcebreakerQuestion(checkInQuestion, round.question)) {
    phase.checkInQuestion = checkInQuestion
    return saveIcebreaker(meeting, context)
  }
  const next = checkInQuestion
    ? {
        question: checkInQuestion,
        cardId: round.cardId === undefined ? undefined : null,
        kind: 'question' as const,
        isAIWritten: round.isAIWritten
      }
    : await dealQuestion(state, 'question', context.dataLoader)
  return replaceIcebreakerQuestion(state, next, context)
}

export default updateNewCheckInQuestion
