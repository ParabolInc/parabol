import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import TeamMemberId from '../../../../client/shared/gqlIds/TeamMemberId'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import getPhase from '../../../utils/getPhase'
import {getIcebreakerRoundId} from '../../../utils/icebreakerRound'
import publish from '../../../utils/publish'
import touchMeetingActivity from '../../mutations/helpers/touchMeetingActivity'
import type {MutationResolvers} from '../resolverTypes'

const MAX_TEXT_LENGTH = 500

const badUserInput = (message: string) =>
  new GraphQLError(message, {extensions: {code: 'BAD_USER_INPUT'}})

const isKlipyUrl = (url: string) => {
  try {
    const {protocol, hostname} = new URL(url)
    return protocol === 'https:' && (hostname === 'klipy.com' || hostname.endsWith('.klipy.com'))
  } catch {
    return false
  }
}

const updateIcebreakerResponse: MutationResolvers['updateIcebreakerResponse'] = async (
  _source,
  {meetingId, roundId, response},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const meeting = await dataLoader.get('newMeetings').load(meetingId)
  if (!meeting) throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
  if (meeting.endedAt) {
    throw new GraphQLError('Meeting has already ended', {extensions: {code: 'CONFLICT'}})
  }
  const checkInPhase = getPhase(meeting.phases, 'checkin')
  if (!checkInPhase) throw badUserInput('This meeting has no Icebreaker')
  const viewerStage = checkInPhase.stages.find(
    ({teamMemberId}) => TeamMemberId.split(teamMemberId).userId === viewerId
  )
  if (!viewerStage) {
    throw new GraphQLError('Join the Icebreaker to answer it', {extensions: {code: 'CONFLICT'}})
  }
  // an answer is stamped with its question's round when it's given, so a pin still saving as the question
  // changes is refused instead of landing on the next question
  if (roundId !== getIcebreakerRoundId(checkInPhase)) {
    throw new GraphQLError(
      'The question changed, so this answer is for one that’s no longer asked',
      {
        extensions: {code: 'CONFLICT'}
      }
    )
  }

  // VALIDATION
  const {spectrumPosition, gifUrl, text} = response
  if (text === undefined && spectrumPosition === undefined && gifUrl === undefined) {
    throw badUserInput('The answer has nothing to save')
  }
  const words = text === undefined ? undefined : text?.trim() || null
  if (words && words.length > MAX_TEXT_LENGTH) {
    throw badUserInput(`text can be at most ${MAX_TEXT_LENGTH} characters`)
  }
  if (spectrumPosition != null && !(spectrumPosition >= 0 && spectrumPosition <= 1)) {
    throw badUserInput('spectrumPosition must be between 0 and 1')
  }
  if (gifUrl != null && (gifUrl.length > 1000 || !isKlipyUrl(gifUrl))) {
    throw badUserInput('gifUrl must be a result from searchGifs')
  }
  // Kysely skips undefined fields on update. Explicit null clears a saved field.
  const answer = {text: words, spectrumPosition, gifUrl}

  // RESOLUTION
  await getKysely()
    .insertInto('IcebreakerResponse')
    .values({meetingId, userId: viewerId, roundId, ...answer})
    .onConflict((oc) => oc.columns(['meetingId', 'roundId', 'userId']).doUpdateSet(answer))
    .execute()
  dataLoader.clearAll('icebreakerResponses')
  await touchMeetingActivity(dataLoader, meetingId)
  const data = {meetingId, stageId: viewerStage.id}
  publish(SubscriptionChannel.MEETING, meetingId, 'UpdateIcebreakerResponsePayload', data, {
    mutatorId,
    operationId: dataLoader.share()
  })
  return data
}

export default updateIcebreakerResponse
