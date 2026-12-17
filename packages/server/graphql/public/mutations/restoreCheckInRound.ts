import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import getPhase from '../../../utils/getPhase'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const restoreCheckInRound: MutationResolvers['restoreCheckInRound'] = async (
  _source,
  {meetingId},
  {dataLoader, socketId: mutatorId}
) => {
  const pg = getKysely()
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const meeting = await dataLoader.get('newMeetings').load(meetingId)
  if (!meeting) throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
  const {endedAt, facilitatorStageId, phases} = meeting
  if (endedAt) throw new GraphQLError('Meeting has already ended', {extensions: {code: 'CONFLICT'}})
  const checkInPhase = getPhase(phases, 'checkin')
  const {replacedRound, checkInCardId, skippedCheckInCardIds = [], stages} = checkInPhase
  if (!replacedRound) {
    throw new GraphQLError('The Icebreaker has no restart to undo', {
      extensions: {code: 'CONFLICT'}
    })
  }
  if (!stages.some(({id}) => id === facilitatorStageId)) {
    throw new GraphQLError(
      'The meeting has moved past the Icebreaker, so its round can’t come back',
      {
        extensions: {code: 'CONFLICT'}
      }
    )
  }

  // RESOLUTION
  const restoredCardId = replacedRound.checkInCardId
  // nothing swapped away in this meeting is dealt again, including the question the undo replaces
  const skippedCardIds = new Set([
    ...(replacedRound.skippedCheckInCardIds ?? []),
    ...skippedCheckInCardIds,
    ...(checkInCardId ? [checkInCardId] : [])
  ])
  if (restoredCardId) skippedCardIds.delete(restoredCardId)
  const completedStageIds = new Set(replacedRound.completedStageIds)
  checkInPhase.checkInQuestion = replacedRound.checkInQuestion
  checkInPhase.checkInCardId = restoredCardId
  checkInPhase.skippedCheckInCardIds = [...skippedCardIds]
  checkInPhase.checkInRoundId = replacedRound.checkInRoundId ?? checkInPhase.checkInRoundId
  checkInPhase.isAIWrittenQuestion = replacedRound.isAIWrittenQuestion
  checkInPhase.checkInKind = replacedRound.checkInKind
  checkInPhase.replacedRound = null
  stages.forEach((stage) => {
    stage.isComplete = completedStageIds.has(stage.id)
  })
  const restoredFacilitatorStageId = stages.some(({id}) => id === replacedRound.facilitatorStageId)
    ? replacedRound.facilitatorStageId!
    : facilitatorStageId
  await pg
    .updateTable('NewMeeting')
    .set({phases: JSON.stringify(phases), facilitatorStageId: restoredFacilitatorStageId})
    .where('id', '=', meetingId)
    .execute()
  dataLoader.clearAll('newMeetings')
  const data = {meetingId}
  publish(SubscriptionChannel.MEETING, meetingId, 'RestoreCheckInRoundPayload', data, subOptions)
  return data
}

export default restoreCheckInRound
