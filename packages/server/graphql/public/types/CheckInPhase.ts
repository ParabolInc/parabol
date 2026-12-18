import type {CheckInPhase as CheckInPhaseDB} from '../../../postgres/types/NewMeetingPhase'
import {getIcebreakerCard} from '../../../utils/dealIcebreakerCard'
import {getIcebreakerRound} from '../../../utils/icebreakerRound'
import type {CheckInPhaseResolvers} from '../resolverTypes'

export interface CheckInPhaseSource extends CheckInPhaseDB {
  meetingId: string
  teamId: string
}

const CheckInPhase: CheckInPhaseResolvers = {
  __isTypeOf: ({phaseType}) => phaseType === 'checkin',
  clearedTurnCount: ({replacedRound}) => replacedRound?.completedStageIds.length ?? 0,
  icebreakerCard: (phase) => {
    const {cardId} = getIcebreakerRound(phase)
    return cardId ? (getIcebreakerCard(cardId) ?? null) : null
  },
  icebreakerKind: (phase) => getIcebreakerRound(phase).kind,
  icebreakerRoundId: (phase) => getIcebreakerRound(phase).id
}

export default CheckInPhase
