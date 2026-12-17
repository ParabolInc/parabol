import type {CheckInPhase as CheckInPhaseDB} from '../../../postgres/types/NewMeetingPhase'
import {getCheckInCard} from '../../../utils/dealCheckInCard'
import type {CheckInPhaseResolvers} from '../resolverTypes'

export interface CheckInPhaseSource extends CheckInPhaseDB {
  meetingId: string
  teamId: string
}

const CheckInPhase: CheckInPhaseResolvers = {
  __isTypeOf: ({phaseType}) => phaseType === 'checkin',
  clearedTurnCount: ({replacedRound}) => replacedRound?.completedStageIds.length ?? 0,
  checkInCard: ({checkInCardId}) =>
    checkInCardId ? (getCheckInCard(checkInCardId) ?? null) : null,
  checkInKind: ({checkInCardId, checkInKind}) =>
    (checkInCardId ? getCheckInCard(checkInCardId)?.kind : undefined) ?? checkInKind ?? 'question'
}

export default CheckInPhase
