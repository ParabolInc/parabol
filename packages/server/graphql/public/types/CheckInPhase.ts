import type {CheckInPhase as CheckInPhaseDB} from '../../../postgres/types/NewMeetingPhase'
import {getIcebreakerCard} from '../../../utils/dealIcebreakerCard'
import type {CheckInPhaseResolvers} from '../resolverTypes'

export interface CheckInPhaseSource extends CheckInPhaseDB {
  meetingId: string
  teamId: string
}

const CheckInPhase: CheckInPhaseResolvers = {
  __isTypeOf: ({phaseType}) => phaseType === 'checkin',
  clearedTurnCount: ({replacedRound}) => replacedRound?.completedStageIds.length ?? 0,
  icebreakerCard: ({icebreakerCardId}) =>
    icebreakerCardId ? (getIcebreakerCard(icebreakerCardId) ?? null) : null,
  icebreakerKind: ({icebreakerCardId, icebreakerKind}) =>
    (icebreakerCardId ? getIcebreakerCard(icebreakerCardId)?.kind : undefined) ??
    icebreakerKind ??
    'question'
}

export default CheckInPhase
