import findStageAfterId from 'parabol-client/utils/meetings/findStageAfterId'
import findStageBeforeId from 'parabol-client/utils/meetings/findStageBeforeId'
import findStageById from 'parabol-client/utils/meetings/findStageById'
import type GenericMeetingPhase from '../../../database/types/GenericMeetingPhase'

const getNextFacilitatorStageAfterStageRemoved = (
  facilitatorStageId: string | undefined,
  removedStageId: string,
  phases: readonly GenericMeetingPhase[]
) => {
  const facilitatorOnStage = facilitatorStageId === removedStageId
  if (!facilitatorOnStage) {
    return findStageById(phases, facilitatorStageId)?.stage
  }
  // get the next stage. if this is the last stage, get the previous one
  const nextStageRes =
    findStageAfterId(phases, removedStageId) ?? findStageBeforeId(phases, removedStageId)
  return nextStageRes?.stage
}

export default getNextFacilitatorStageAfterStageRemoved
