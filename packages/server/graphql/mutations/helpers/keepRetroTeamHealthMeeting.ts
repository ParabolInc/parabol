import type {RetrospectiveMeeting} from '../../../postgres/types/Meeting'
import type {DataLoaderWorker} from '../../graphql'
import getOpenTeamHealthMeeting from './getOpenTeamHealthMeeting'
import getRetroTeamHealthPhase from './getRetroTeamHealthPhase'

// a retro done with its Team Health phase, as the phase completes or the retro ends, keeps the check
// it showed. This sets it on the phase only: the caller writes the phases
const keepRetroTeamHealthMeeting = async (
  retro: RetrospectiveMeeting,
  dataLoader: DataLoaderWorker
) => {
  const phase = getRetroTeamHealthPhase(retro.phases)
  if (!phase || phase.teamHealthMeetingId) return
  const check = await getOpenTeamHealthMeeting(retro.teamId, dataLoader)
  if (check) phase.teamHealthMeetingId = check.id
}

export default keepRetroTeamHealthMeeting
