import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import TeamMemberId from '../../../../client/shared/gqlIds/TeamMemberId'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import {getCheckInRoundId} from '../../../utils/checkInRound'
import getPhase from '../../../utils/getPhase'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const MAX_TEXT_LENGTH = 500
const MAX_NOTES_LENGTH = 2000
const MAX_LABEL_LENGTH = 40
const MAX_GIF_SEARCH_LENGTH = 100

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

const updateCheckInResponse: MutationResolvers['updateCheckInResponse'] = async (
  _source,
  {meetingId, response},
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
          gifHeight: gif?.height ?? null,
          gifSearch: gif ? toWords(gif.search, MAX_GIF_SEARCH_LENGTH, 'gif.search') : null
        }
  const answer = {
    text: toWords(response.text, MAX_TEXT_LENGTH, 'text'),
    notes: toWords(response.notes, MAX_NOTES_LENGTH, 'notes'),
    spectrumPosition,
    spectrumStartLabel: toWords(
      response.spectrumStartLabel,
      MAX_LABEL_LENGTH,
      'spectrumStartLabel'
    ),
    spectrumEndLabel: toWords(response.spectrumEndLabel, MAX_LABEL_LENGTH, 'spectrumEndLabel'),
    ...gifFields
  }
  const changedFields = Object.entries(answer).filter(([, value]) => value !== undefined)
  if (changedFields.length === 0) throw badUserInput('The answer has nothing to save')

  // RESOLUTION
  await getKysely()
    .insertInto('CheckInResponse')
    .values({meetingId, userId: viewerId, roundId: getCheckInRoundId(checkInPhase), ...answer})
    .onConflict((oc) => oc.columns(['meetingId', 'roundId', 'userId']).doUpdateSet(answer))
    .execute()
  dataLoader.clearAll('checkInResponses')
  const data = {meetingId, stageId: viewerStage.id}
  // notes are private, so changing only them tells the meeting nothing
  const isNotesOnly = changedFields.every(([field]) => field === 'notes')
  if (!isNotesOnly) {
    const operationId = dataLoader.share()
    publish(SubscriptionChannel.MEETING, meetingId, 'UpdateCheckInResponsePayload', data, {
      mutatorId,
      operationId
    })
  }
  return data
}

export default updateCheckInResponse
