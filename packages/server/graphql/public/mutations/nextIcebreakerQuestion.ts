import {GraphQLError} from 'graphql'
import {
  isSameIcebreakerQuestion,
  toStoredIcebreakerQuestion
} from '../../../utils/icebreakerQuestion'
import {
  dealQuestion,
  getRoundToReset,
  loadIcebreaker,
  replaceIcebreakerQuestion
} from '../../mutations/helpers/changeIcebreakerQuestion'
import {generateIcebreakerQuestionForTeam} from '../../mutations/helpers/generateIcebreakerQuestionForTeam'
import {isGifSearchAvailable} from '../../mutations/helpers/getOpeningIcebreakerCardKinds'
import touchMeetingActivity from '../../mutations/helpers/touchMeetingActivity'
import type {MutationResolvers} from '../resolverTypes'

const nextIcebreakerQuestion: MutationResolvers['nextIcebreakerQuestion'] = async (
  _source,
  {meetingId, roundId, kind, confirmReset = false},
  context
) => {
  const {dataLoader} = context
  const state = await loadIcebreaker(meetingId, roundId, dataLoader)
  const {meeting, phase, round} = state
  const nextKind = kind ?? round.kind
  if (nextKind === 'picture' && !isGifSearchAvailable()) {
    throw new GraphQLError('This server has no GIF search, so it can’t deal picture cards', {
      extensions: {code: 'NOT_IMPLEMENTED'}
    })
  }
  // Only Refresh tries AI. Switching kinds always deals a card.
  const tryAI = kind == null && nextKind !== 'spectrum'
  if (tryAI && !confirmReset) await getRoundToReset(state, dataLoader, confirmReset)
  const generated = tryAI
    ? await generateIcebreakerQuestionForTeam(meeting.teamId, phase, dataLoader, nextKind)
    : null
  const next =
    generated && !isSameIcebreakerQuestion(generated, round.question)
      ? {
          question: toStoredIcebreakerQuestion(generated),
          kind: nextKind,
          cardId: null,
          isAIWritten: true
        }
      : await dealQuestion(state, nextKind)

  // Someone may have joined, answered, advanced, or changed the question while AI wrote.
  dataLoader.get('newMeetings').clear(meetingId)
  dataLoader.get('icebreakerResponsesByMeetingId').clear(meetingId)
  const current = await loadIcebreaker(meetingId, roundId, dataLoader)
  const data = await replaceIcebreakerQuestion(current, next, context, confirmReset)
  await touchMeetingActivity(dataLoader, meetingId)
  return data
}

export default nextIcebreakerQuestion
