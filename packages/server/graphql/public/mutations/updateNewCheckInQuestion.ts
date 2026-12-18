import {isSameIcebreakerQuestion} from '../../../utils/icebreakerQuestion'
import {
  dealQuestion,
  loadIcebreaker,
  replaceIcebreakerQuestion,
  saveIcebreaker
} from '../../mutations/helpers/changeIcebreakerQuestion'
import touchMeetingActivity from '../../mutations/helpers/touchMeetingActivity'
import type {MutationResolvers} from '../resolverTypes'

const updateNewCheckInQuestion: MutationResolvers['updateNewCheckInQuestion'] = async (
  _source,
  {meetingId, roundId, checkInQuestion},
  context
) => {
  const {dataLoader} = context
  const state = await loadIcebreaker(meetingId, roundId, dataLoader)
  const {meeting, phase, round} = state
  // Formatting changes and blur events keep the current round and its answers.
  if (checkInQuestion && isSameIcebreakerQuestion(checkInQuestion, round.question)) {
    phase.checkInQuestion = checkInQuestion
    const sameQuestionData = await saveIcebreaker(meeting, context)
    await touchMeetingActivity(dataLoader, meetingId)
    return sameQuestionData
  }
  const next = checkInQuestion
    ? {
        question: checkInQuestion,
        cardId: round.cardId === undefined ? undefined : null,
        kind: 'question' as const,
        isAIWritten: round.isAIWritten
      }
    : await dealQuestion(state, 'question')
  const replacedQuestionData = await replaceIcebreakerQuestion(state, next, context)
  await touchMeetingActivity(dataLoader, meetingId)
  return replacedQuestionData
}

export default updateNewCheckInQuestion
