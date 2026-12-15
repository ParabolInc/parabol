import TeamMemberId from '../../../../client/shared/gqlIds/TeamMemberId'
import type {CheckInStage as CheckInStageDB} from '../../../postgres/types/NewMeetingPhase'
import {getUserId} from '../../../utils/authorization'
import {
  getCheckInRoundId,
  hasAnswer,
  hasShareableAnswer,
  isCheckInTurnStarted
} from '../../../utils/checkInRound'
import getGroupedReactjis from '../../../utils/getGroupedReactjis'
import getPhase from '../../../utils/getPhase'
import type {DataLoaderWorker} from '../../graphql'
import type {CheckInStageResolvers} from '../resolverTypes'

export interface CheckInStageSource extends CheckInStageDB {
  meetingId: string
  teamId: string
}

const loadCurrentAnswer = async (
  meetingId: string,
  teamMemberId: string,
  dataLoader: DataLoaderWorker
) => {
  const [meeting, responses] = await Promise.all([
    dataLoader.get('newMeetings').loadNonNull(meetingId),
    dataLoader.get('checkInResponsesByMeetingId').load(meetingId)
  ])
  const roundId = getCheckInRoundId(getPhase(meeting.phases, 'checkin'))
  const {userId} = TeamMemberId.split(teamMemberId)
  const response = responses.find((row) => row.roundId === roundId && row.userId === userId)
  return {facilitatorStageId: meeting.facilitatorStageId, response, userId}
}

const CheckInStage: CheckInStageResolvers = {
  __isTypeOf: ({phaseType}) => phaseType === 'checkin',
  response: async (stage, _args, {authToken, dataLoader}) => {
    const {meetingId, teamMemberId} = stage
    const {facilitatorStageId, response, userId} = await loadCurrentAnswer(
      meetingId,
      teamMemberId,
      dataLoader
    )
    if (!response) return null
    if (userId === getUserId(authToken)) return hasAnswer(response) ? response : null
    return hasShareableAnswer(response) && isCheckInTurnStarted(stage, facilitatorStageId)
      ? response
      : null
  },
  hasResponse: async ({meetingId, teamMemberId}, _args, {dataLoader}) => {
    const {response} = await loadCurrentAnswer(meetingId, teamMemberId, dataLoader)
    return !!response && hasShareableAnswer(response)
  },
  reactjis: async ({id, meetingId, teamMemberId}, _args, {authToken, dataLoader}) => {
    const {response} = await loadCurrentAnswer(meetingId, teamMemberId, dataLoader)
    return getGroupedReactjis(response?.reactjis ?? [], getUserId(authToken), id)
  }
}

export default CheckInStage
