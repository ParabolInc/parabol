import type {RetrospectiveMeeting} from '../../../postgres/types/Meeting'
import type {DataLoaderWorker} from '../../graphql'
import getOpenTeamHealthMeeting from './getOpenTeamHealthMeeting'
import getRetroTeamHealthStage from './getRetroTeamHealthStage'

// the check a retro shows: the one saved to it, else, until its Team Health phase is complete, the
// team's open check. Recurring retros and checks never pair up early that way, and a check started
// elsewhere mid-retro still shows. saveRetroTeamHealthMeeting saves it once the retro is done with it
const getRetroTeamHealthMeeting = async (
  retro: Pick<RetrospectiveMeeting, 'teamHealthMeetingId' | 'phases' | 'endedAt' | 'teamId'>,
  dataLoader: DataLoaderWorker
) => {
  const {teamHealthMeetingId, phases, endedAt, teamId} = retro
  if (teamHealthMeetingId) {
    const check = await dataLoader.get('newMeetings').load(teamHealthMeetingId)
    return check?.meetingType === 'teamHealth' ? check : null
  }
  const stage = getRetroTeamHealthStage(phases)
  if (!stage || stage.isComplete || endedAt) return null
  return getOpenTeamHealthMeeting(teamId, dataLoader)
}

export default getRetroTeamHealthMeeting
