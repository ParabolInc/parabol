import type {NewMeetingPhase} from '../../../postgres/types/NewMeetingPhase'
import getPhase from '../../../utils/getPhase'

// the retro's Team Health phase, when it shows the team's check. An older retro ran a one-question
// pulse there instead, whose stage has labels to vote on
const getRetroTeamHealthPhase = (phases: NewMeetingPhase[]) => {
  const phase = getPhase(phases, 'TEAM_HEALTH')
  return phase && phase.stages[0].labels.length === 0 ? phase : undefined
}

export default getRetroTeamHealthPhase
