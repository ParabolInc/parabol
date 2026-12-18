import type {RecordProxy, RecordSourceSelectorProxy} from 'relay-runtime'
import getBaseRecord from '../../utils/relay/getBaseRecord'
import {setLocalStageAndPhase} from '../../utils/relay/updateLocalStage'

// a viewer on the facilitator's stage moves with the facilitator, as when the facilitator navigates
const followFacilitatorStage = (
  store: RecordSourceSelectorProxy,
  meeting: RecordProxy | null | undefined
) => {
  if (!meeting) return
  const meetingId = meeting.getDataID()
  const facilitatorStageId = meeting.getValue('facilitatorStageId')
  const oldFacilitatorStageId = getBaseRecord(store, meetingId)?.facilitatorStageId
  const viewerStageId = meeting.getLinkedRecord('localStage')?.getValue('id')
  if (typeof facilitatorStageId !== 'string' || facilitatorStageId === oldFacilitatorStageId) return
  if (viewerStageId !== oldFacilitatorStageId) return
  setLocalStageAndPhase(store, meetingId, facilitatorStageId)
}

export default followFacilitatorStage
