import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import startStage_ from 'parabol-client/utils/startStage_'
import generateUID from '../../../generateUID'
import getKysely from '../../../postgres/getKysely'
import {
  isSameIcebreakerQuestion,
  toStoredIcebreakerQuestion
} from '../../../utils/dealIcebreakerCard'
import getPhase from '../../../utils/getPhase'
import {getIcebreakerRound, setIcebreakerRound} from '../../../utils/icebreakerRound'
import publish from '../../../utils/publish'
import {
  dealIcebreakerCardForTeam,
  isGifSearchAvailable
} from '../../mutations/helpers/dealIcebreakerCardForTeam'
import {generateIcebreakerQuestionForTeam} from '../../mutations/helpers/generateIcebreakerQuestionForTeam'
import type {MutationResolvers} from '../resolverTypes'

const updateNewCheckInQuestion: MutationResolvers['updateNewCheckInQuestion'] = async (
  _source,
  {meetingId, checkInQuestion, restartRound, kind, generate},
  {dataLoader, socketId: mutatorId}
) => {
  const pg = getKysely()
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  if (generate && checkInQuestion) {
    throw new GraphQLError('Generate a question or type one, but not both', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  if (generate && kind === 'spectrum') {
    throw new GraphQLError(
      'AI writes plain and picture questions, but a spectrum needs its drawing',
      {
        extensions: {code: 'BAD_USER_INPUT'}
      }
    )
  }
  const aiKind = kind === 'picture' ? 'picture' : 'question'
  if (kind === 'picture' && !isGifSearchAvailable()) {
    throw new GraphQLError('This server has no GIF search, so it can’t deal picture cards', {
      extensions: {code: 'NOT_IMPLEMENTED'}
    })
  }
  const loadCheckIn = async () => {
    const meeting = await dataLoader.get('newMeetings').load(meetingId)
    if (!meeting) throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
    if (meeting.endedAt) {
      throw new GraphQLError('Meeting has already ended', {extensions: {code: 'CONFLICT'}})
    }
    const checkInPhase = getPhase(meeting.phases, 'checkin')
    if (restartRound && !checkInPhase.stages.some(({id}) => id === meeting.facilitatorStageId)) {
      throw new GraphQLError(
        'The meeting has moved past the Icebreaker, so its round can’t start over',
        {extensions: {code: 'CONFLICT'}}
      )
    }
    return {meeting, checkInPhase}
  }
  const {meeting: meetingBeforeWriting, checkInPhase: checkInPhaseBeforeWriting} =
    await loadCheckIn()
  const {teamId} = meetingBeforeWriting
  // AI writes before anything changes, and where it can't, the deck deals the same kind instead
  const generatedQuestion = generate
    ? await generateIcebreakerQuestionForTeam(teamId, checkInPhaseBeforeWriting, dataLoader, aiKind)
    : null
  const dealtCard =
    checkInQuestion || generatedQuestion
      ? null
      : await dealIcebreakerCardForTeam(
          teamId,
          dataLoader,
          [kind ?? 'question'],
          [
            ...(checkInPhaseBeforeWriting.skippedIcebreakerCardIds ?? []),
            ...(checkInPhaseBeforeWriting.icebreakerCardId
              ? [checkInPhaseBeforeWriting.icebreakerCardId]
              : [])
          ]
        )
  // people join and the facilitator moves on while AI writes, so the meeting is read again before it's written
  dataLoader.get('newMeetings').clear(meetingId)
  const {meeting, checkInPhase} = await loadCheckIn()
  const {facilitatorStageId, phases} = meeting
  const currentRound = getIcebreakerRound(checkInPhase)

  // RESOLUTION
  const {skippedIcebreakerCardIds = [], stages} = checkInPhase
  const [firstStage] = stages
  if (restartRound) {
    checkInPhase.replacedRound = {
      round: currentRound,
      completedStageIds: stages.filter(({isComplete}) => isComplete).map(({id}) => id),
      facilitatorStageId
    }
    stages.forEach((stage) => {
      stage.isComplete = false
    })
    startStage_(firstStage)
  }
  const nextQuestion = dealtCard
    ? toStoredIcebreakerQuestion(dealtCard.text)
    : generatedQuestion
      ? toStoredIcebreakerQuestion(generatedQuestion)
      : checkInQuestion
  const isSameQuestion = isSameIcebreakerQuestion(nextQuestion, currentRound.question)
  // a meeting from before the deck keeps no card, nor cards to skip, until its first card is dealt
  if (currentRound.cardId !== undefined || dealtCard) {
    checkInPhase.skippedIcebreakerCardIds =
      currentRound.cardId && !isSameQuestion
        ? [...skippedIcebreakerCardIds, currentRound.cardId]
        : skippedIcebreakerCardIds
  }
  setIcebreakerRound(
    checkInPhase,
    isSameQuestion
      ? // the editor sends its words back on blur, and a tweak like a question mark keeps the round and its answers
        {...currentRound, question: nextQuestion}
      : // a new question collects a new round of answers, which hides the old round's with its question
        {
          id: generateUID(),
          question: nextQuestion,
          cardId: dealtCard?.id ?? (currentRound.cardId === undefined ? undefined : null),
          kind: dealtCard?.kind ?? (generatedQuestion ? aiKind : 'question'),
          // an edit of an AI-written question still asks what AI wrote, so it still counts on Starter
          isAIWritten: !!generatedQuestion || (!!checkInQuestion && currentRound.isAIWritten)
        }
  )
  await pg
    .updateTable('NewMeeting')
    .set({
      phases: JSON.stringify(phases),
      facilitatorStageId: restartRound ? firstStage.id : facilitatorStageId
    })
    .where('id', '=', meetingId)
    .execute()
  dataLoader.clearAll('newMeetings')
  const data = {meetingId}
  publish(
    SubscriptionChannel.MEETING,
    meetingId,
    'UpdateNewCheckInQuestionPayload',
    data,
    subOptions
  )
  return data
}

export default updateNewCheckInQuestion
