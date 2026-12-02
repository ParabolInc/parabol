import type {RetrospectiveMeeting} from '../../../postgres/types/Meeting'
import type {DataLoaderWorker} from '../../graphql'
import getOpenTeamHealthMeeting from './getOpenTeamHealthMeeting'
import getRetroTeamHealthPhase from './getRetroTeamHealthPhase'

// the check a retro shows: the one saved to its Team Health phase, else, until that phase is complete,
// the team's open check. Recurring retros and checks never pair up early that way, and a check started
// elsewhere mid-retro still shows. The check is saved once the retro is done with it
const getRetroTeamHealthMeeting = async (
  retro: Pick<RetrospectiveMeeting, 'phases' | 'endedAt' | 'teamId'>,
  dataLoader: DataLoaderWorker
) => {
  const {phases, endedAt, teamId} = retro
  const phase = getRetroTeamHealthPhase(phases)
  if (!phase) return null
  if (phase.teamHealthMeetingId) {
    const check = await dataLoader.get('newMeetings').load(phase.teamHealthMeetingId)
    return check?.meetingType === 'teamHealth' ? check : null
  }
  if (phase.stages[0].isComplete || endedAt) return null
  return getOpenTeamHealthMeeting(teamId, dataLoader)
}

export default getRetroTeamHealthMeeting
