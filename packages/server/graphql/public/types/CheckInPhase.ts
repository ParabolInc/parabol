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
  roundId: (phase) => getIcebreakerRound(phase).id,
  icebreakerKind: (phase) => getIcebreakerRound(phase).kind,
  wasRestarted: ({replacedRound}) => !!replacedRound,
  spectrum: ({icebreakerCardId}) => {
    const spectrum = icebreakerCardId && getIcebreakerCard(icebreakerCardId)?.spectrum
    if (!spectrum) return null
    const {
      picture,
      ends: [start, end]
    } = spectrum
    return {artworkKey: picture, start, end}
  }
}

export default CheckInPhase
