import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import type {DataLoaderInstance} from '../../../dataloader/RootDataLoader'
import type {CheckInPhase, NewMeetingPhase} from '../../../postgres/types/NewMeetingPhase'
import {
  getCheckInRoundId,
  hasShareableAnswer,
  isCheckInTurnStarted
} from '../../../utils/checkInRound'

const isCheckInPhase = (phase: NewMeetingPhase): phase is CheckInPhase =>
  phase.phaseType === 'checkin'

// reactions to a turn live on its author's answer for the current question, so they swap and Undo with it
export const loadCheckInTurn = async (
  meetingId: string,
  stageId: string,
  dataLoader: DataLoaderInstance
) => {
  const [meeting, responses] = await Promise.all([
    dataLoader.get('newMeetings').load(meetingId),
    dataLoader.get('checkInResponsesByMeetingId').load(meetingId)
  ])
  const checkInPhase = meeting?.phases.find(isCheckInPhase)
  const stage = checkInPhase?.stages.find(({id}) => id === stageId)
  if (!meeting || !checkInPhase || !stage) return null
  const roundId = getCheckInRoundId(checkInPhase)
  const {userId: authorId} = TeamMemberId.split(stage.teamMemberId)
  const response = responses.find((row) => row.roundId === roundId && row.userId === authorId)
  return {
    stage: {...stage, meetingId, teamId: meeting.teamId},
    roundId,
    authorId,
    reactjis: response?.reactjis ?? [],
    isAnswered: !!response && hasShareableAnswer(response),
    isStarted: isCheckInTurnStarted(stage, meeting.facilitatorStageId)
  }
}
