import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import {makeCheckinQuestion} from 'parabol-client/utils/makeCheckinGreeting'
import startStage_ from 'parabol-client/utils/startStage_'
import generateUID from '../../../generateUID'
import getKysely from '../../../postgres/getKysely'
import {
  getIcebreakerCardIdForQuestion,
  isSameIcebreakerQuestion,
  toStoredIcebreakerQuestion
} from '../../../utils/dealIcebreakerCard'
import getPhase from '../../../utils/getPhase'
import {getIcebreakerRoundId} from '../../../utils/icebreakerRound'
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
  // AI writes before anything changes. When it can't (it's off, a Starter team has used its AI meetings,
  // or it fails), the deck deals the same kind instead, so asking for one always brings a new question
  const generatedQuestion = generate
    ? await generateIcebreakerQuestionForTeam(
        teamId,
        checkInPhaseBeforeWriting,
        dataLoader,
        aiKind
      ).catch((error: unknown) => {
        if (error instanceof GraphQLError) return null
        throw error
      })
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
  const replacedQuestion = checkInPhase.checkInQuestion

  // RESOLUTION
  const {icebreakerCardId, skippedIcebreakerCardIds = [], stages} = checkInPhase
  const [firstStage] = stages
  if (restartRound) {
    checkInPhase.replacedRound = {
      checkInQuestion: replacedQuestion,
      icebreakerCardId,
      skippedIcebreakerCardIds,
      completedStageIds: stages.filter(({isComplete}) => isComplete).map(({id}) => id),
      icebreakerRoundId: getIcebreakerRoundId(checkInPhase),
      facilitatorStageId,
      isAIWrittenQuestion: checkInPhase.isAIWrittenQuestion,
      icebreakerKind: checkInPhase.icebreakerKind
    }
    stages.forEach((stage) => {
      stage.isComplete = false
    })
    startStage_(firstStage)
  }
  checkInPhase.checkInQuestion =
    checkInQuestion ||
    toStoredIcebreakerQuestion(
      generatedQuestion ??
        dealtCard?.text ??
        makeCheckinQuestion(Math.floor(Math.random() * 1000), teamId)
    )
  // undefined means the meeting began before the deck existed, so a typed question leaves it that way
  if (icebreakerCardId !== undefined || dealtCard) {
    // the editor sends its words back on blur, so the current card's own words keep the card
    const isCurrentCardsText =
      !!icebreakerCardId &&
      getIcebreakerCardIdForQuestion(checkInPhase.checkInQuestion) === icebreakerCardId
    const nextCardId = dealtCard?.id ?? (isCurrentCardsText ? icebreakerCardId : null)
    checkInPhase.icebreakerCardId = nextCardId
    checkInPhase.skippedIcebreakerCardIds =
      icebreakerCardId && icebreakerCardId !== nextCardId
        ? [...skippedIcebreakerCardIds, icebreakerCardId]
        : skippedIcebreakerCardIds
  }
  // a new question collects a new round of answers, which hides the old round's with its question
  if (!isSameIcebreakerQuestion(checkInPhase.checkInQuestion, replacedQuestion)) {
    checkInPhase.icebreakerRoundId = generateUID()
    // an edit of an AI-written question still asks what AI wrote, so it still counts on Starter
    checkInPhase.isAIWrittenQuestion =
      !!generatedQuestion || (!!checkInQuestion && !!checkInPhase.isAIWrittenQuestion)
    // a card says what kind of question it is, so only a question AI wrote keeps a kind of its own
    checkInPhase.icebreakerKind = generatedQuestion ? aiKind : undefined
  }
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
