import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import startStage_ from 'parabol-client/utils/startStage_'
import generateUID from '../../../generateUID'
import getKysely from '../../../postgres/getKysely'
import type {AnyMeeting} from '../../../postgres/types/Meeting'
import type {IcebreakerRound} from '../../../postgres/types/NewMeetingPhase'
import {toStoredIcebreakerQuestion} from '../../../utils/dealIcebreakerCard'
import getPhase from '../../../utils/getPhase'
import {getIcebreakerRound, hasAnswer, setIcebreakerRound} from '../../../utils/icebreakerRound'
import publish from '../../../utils/publish'
import type {DataLoaderWorker, GQLContext} from '../../graphql'
import {dealIcebreakerCardForTeam} from './dealIcebreakerCardForTeam'

// Older clients can still edit or deal a plain question without identifying a round.
export const loadIcebreaker = async (
  meetingId: string,
  roundId: string | null | undefined,
  dataLoader: DataLoaderWorker
) => {
  const meeting = await dataLoader.get('newMeetings').load(meetingId)
  if (!meeting) throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
  if (meeting.endedAt) {
    throw new GraphQLError('Meeting has already ended', {extensions: {code: 'CONFLICT'}})
  }
  const phase = getPhase(meeting.phases, 'checkin')
  if (!phase) {
    throw new GraphQLError('This meeting has no Icebreaker', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  const round = await getIcebreakerRound(phase, dataLoader)
  if (roundId != null) {
    if (!phase.stages.some(({id}) => id === meeting.facilitatorStageId)) {
      throw new GraphQLError('The meeting has moved past the Icebreaker', {
        extensions: {code: 'CONFLICT'}
      })
    }
    if (round.id !== roundId) {
      throw new GraphQLError('The Icebreaker question has changed', {
        extensions: {code: 'CONFLICT'}
      })
    }
  }
  return {meeting, phase, round, isLegacy: roundId == null}
}

type Icebreaker = Awaited<ReturnType<typeof loadIcebreaker>>

export const dealQuestion = async (
  {meeting, phase, round}: Icebreaker,
  kind: IcebreakerRound['kind'],
  dataLoader: DataLoaderWorker
) => {
  const {id, text} = await dealIcebreakerCardForTeam(
    meeting.teamId,
    dataLoader,
    [kind],
    [...(phase.skippedIcebreakerCardIds ?? []), ...(round.cardId ? [round.cardId] : [])]
  )
  return {question: toStoredIcebreakerQuestion(text), cardId: id, kind, isAIWritten: false}
}

export const saveIcebreaker = async (meeting: AnyMeeting, {dataLoader, socketId}: GQLContext) => {
  const {id: meetingId, phases, facilitatorStageId} = meeting
  await getKysely()
    .updateTable('NewMeeting')
    .set({phases: JSON.stringify(phases), facilitatorStageId})
    .where('id', '=', meetingId)
    .execute()
  dataLoader.clearAll('newMeetings')
  const data = {meetingId}
  publish(SubscriptionChannel.MEETING, meetingId, 'UpdateNewCheckInQuestionPayload', data, {
    mutatorId: socketId,
    operationId: dataLoader.share()
  })
  return data
}

// Check before spending time on AI and again when the question is ready to save.
export const getRoundToReset = async (
  {meeting, phase, round}: Icebreaker,
  dataLoader: DataLoaderWorker,
  confirmReset: boolean
) => {
  const completedStageIds = phase.stages.filter(({isComplete}) => isComplete).map(({id}) => id)
  if (!completedStageIds.length) {
    const responses = await dataLoader.get('icebreakerResponsesByMeetingId').load(meeting.id)
    if (!responses.some((response) => response.roundId === round.id && hasAnswer(response)))
      return null
  }
  if (!confirmReset) {
    throw new GraphQLError('Someone answered in the meantime, so the question was left as it is', {
      extensions: {code: 'CONFLICT'}
    })
  }
  return {round, completedStageIds, facilitatorStageId: meeting.facilitatorStageId}
}

export const replaceIcebreakerQuestion = async (
  state: Icebreaker,
  next: Omit<IcebreakerRound, 'id'>,
  context: GQLContext,
  confirmReset = false
) => {
  const {meeting, phase, round, isLegacy} = state
  if (!isLegacy) {
    phase.replacedRound = await getRoundToReset(state, context.dataLoader, confirmReset)
    if (phase.replacedRound) {
      const {stages} = phase
      for (const stage of stages) stage.isComplete = false
      startStage_(stages[0])
      meeting.facilitatorStageId = stages[0].id
    }
  }
  if (round.cardId) {
    phase.skippedIcebreakerCardIds = [...(phase.skippedIcebreakerCardIds ?? []), round.cardId]
  }
  setIcebreakerRound(phase, {...next, id: generateUID()})
  return saveIcebreaker(meeting, context)
}
