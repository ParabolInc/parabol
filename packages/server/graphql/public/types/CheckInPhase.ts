import type {CheckInPhase as CheckInPhaseDB} from '../../../postgres/types/NewMeetingPhase'
import {getIcebreakerKind, getIcebreakerRoundId} from '../../../utils/icebreakerRound'
import type {CheckInPhaseResolvers} from '../resolverTypes'

export interface CheckInPhaseSource extends CheckInPhaseDB {
  meetingId: string
  teamId: string
}

const CheckInPhase: CheckInPhaseResolvers = {
  __isTypeOf: ({phaseType}) => phaseType === 'checkin',
  roundId: getIcebreakerRoundId,
  icebreakerKind: (phase, _args, {dataLoader}) => getIcebreakerKind(phase, dataLoader),
  wasRestarted: ({replacedRound}) => !!replacedRound,
  spectrum: async (phase, _args, {dataLoader}) => {
    const {icebreakerCardId} = phase
    if (!icebreakerCardId || (await getIcebreakerKind(phase, dataLoader)) !== 'spectrum')
      return null
    const card = await dataLoader.get('icebreakerCards').load(icebreakerCardId)
    return card?.spectrum ?? null
  }
}

export default CheckInPhase
