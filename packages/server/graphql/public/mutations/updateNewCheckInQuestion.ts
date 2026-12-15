import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import {makeCheckinQuestion} from 'parabol-client/utils/makeCheckinGreeting'
import getKysely from '../../../postgres/getKysely'
import {getCheckInCardIdForQuestion, toStoredCheckInQuestion} from '../../../utils/dealCheckInCard'
import getPhase from '../../../utils/getPhase'
import publish from '../../../utils/publish'
import {dealCheckInCardForTeam} from '../../mutations/helpers/dealCheckInCardForTeam'
import type {MutationResolvers} from '../resolverTypes'

const updateNewCheckInQuestion: MutationResolvers['updateNewCheckInQuestion'] = async (
  _source,
  {meetingId, checkInQuestion, restartRound},
  {dataLoader, socketId: mutatorId}
) => {
  const pg = getKysely()
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const meeting = await dataLoader.get('newMeetings').load(meetingId)
  if (!meeting) throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
  const {endedAt, facilitatorStageId, phases, teamId} = meeting
  if (endedAt) throw new GraphQLError('Meeting has already ended', {extensions: {code: 'CONFLICT'}})
  const checkInPhase = getPhase(phases, 'checkin')
  if (restartRound && !checkInPhase.stages.some(({id}) => id === facilitatorStageId)) {
    throw new GraphQLError(
      'The meeting has moved past the Icebreaker, so its round can’t start over',
      {
        extensions: {code: 'CONFLICT'}
      }
    )
  }

  // RESOLUTION
  const {checkInCardId, skippedCheckInCardIds = []} = checkInPhase
  if (restartRound) {
    checkInPhase.replacedRound = {
      checkInQuestion: checkInPhase.checkInQuestion,
      checkInCardId,
      skippedCheckInCardIds,
      completedStageIds: checkInPhase.stages.filter(({isComplete}) => isComplete).map(({id}) => id)
    }
    checkInPhase.stages.forEach((stage) => {
      stage.isComplete = false
    })
  }
  const dealtCard = checkInQuestion
    ? null
    : await dealCheckInCardForTeam(
        teamId,
        dataLoader,
        checkInCardId ? [...skippedCheckInCardIds, checkInCardId] : skippedCheckInCardIds
      )
  checkInPhase.checkInQuestion =
    checkInQuestion ||
    toStoredCheckInQuestion(
      dealtCard?.text ?? makeCheckinQuestion(Math.floor(Math.random() * 1000), teamId)
    )
  // undefined means the meeting began before the deck existed, so a typed question leaves it that way
  if (checkInCardId !== undefined || dealtCard) {
    // the editor sends its words back on blur, so the current card's own words keep the card
    const isCurrentCardsText =
      !!checkInCardId && getCheckInCardIdForQuestion(checkInPhase.checkInQuestion) === checkInCardId
    const nextCardId = dealtCard?.id ?? (isCurrentCardsText ? checkInCardId : null)
    checkInPhase.checkInCardId = nextCardId
    checkInPhase.skippedCheckInCardIds =
      checkInCardId && checkInCardId !== nextCardId
        ? [...skippedCheckInCardIds, checkInCardId]
        : skippedCheckInCardIds
  }
  await pg
    .updateTable('NewMeeting')
    .set({phases: JSON.stringify(phases)})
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
