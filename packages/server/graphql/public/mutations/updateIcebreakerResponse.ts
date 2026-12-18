import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import TeamMemberId from '../../../../client/shared/gqlIds/TeamMemberId'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import getPhase from '../../../utils/getPhase'
import {getIcebreakerRound} from '../../../utils/icebreakerRound'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const MAX_TEXT_LENGTH = 500

const badUserInput = (message: string) =>
  new GraphQLError(message, {extensions: {code: 'BAD_USER_INPUT'}})

// blank words clear a field, so they save as null
const toWords = (words: string | null | undefined, maxLength: number, fieldName: string) => {
  if (words === undefined) return undefined
  const trimmedWords = words?.trim() || null
  if (trimmedWords && trimmedWords.length > maxLength) {
    throw badUserInput(`${fieldName} can be at most ${maxLength} characters`)
  }
  return trimmedWords
}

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
  if (roundId !== getIcebreakerRound(checkInPhase).id) {
    throw new GraphQLError(
      'The question changed, so this answer is for one that’s no longer asked',
      {
        extensions: {code: 'CONFLICT'}
      }
    )
  }

  // VALIDATION
  const {spectrumPosition, gif} = response
  if (spectrumPosition != null && !(spectrumPosition >= 0 && spectrumPosition <= 1)) {
    throw badUserInput('spectrumPosition must be between 0 and 1')
  }
  if (gif && !isKlipyUrl(gif.url)) throw badUserInput('gif must be a result from searchGifs')
  const gifFields =
    gif === undefined
      ? {}
      : {
          gifId: gif?.id ?? null,
          gifUrl: gif?.url ?? null,
          gifWidth: gif?.width ?? null,
          gifHeight: gif?.height ?? null
        }
  const answer = {
    text: toWords(response.text, MAX_TEXT_LENGTH, 'text'),
    spectrumPosition,
    ...gifFields
  }
  const changedFields = Object.entries(answer).filter(([, value]) => value !== undefined)
  if (changedFields.length === 0) throw badUserInput('The answer has nothing to save')

  // RESOLUTION
  await getKysely()
    .insertInto('IcebreakerResponse')
    .values({meetingId, userId: viewerId, roundId, ...answer})
    .onConflict((oc) => oc.columns(['meetingId', 'roundId', 'userId']).doUpdateSet(answer))
    .execute()
  dataLoader.clearAll('icebreakerResponses')
  const data = {meetingId, stageId: viewerStage.id}
  publish(SubscriptionChannel.MEETING, meetingId, 'UpdateIcebreakerResponsePayload', data, {
    mutatorId,
    operationId: dataLoader.share()
  })
  return data
}

export default updateIcebreakerResponse
