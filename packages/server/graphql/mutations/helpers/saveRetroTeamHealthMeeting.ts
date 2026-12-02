import getKysely from '../../../postgres/getKysely'
import type {RetrospectiveMeeting} from '../../../postgres/types/Meeting'
import type {DataLoaderWorker} from '../../graphql'
import getOpenTeamHealthMeeting from './getOpenTeamHealthMeeting'
import getRetroTeamHealthStage from './getRetroTeamHealthStage'

// saves the team's open check to a retro that is done choosing, as its Team Health phase completes or
// the retro ends, so the retro keeps what its team answered
const saveRetroTeamHealthMeeting = async (
  retro: RetrospectiveMeeting,
  dataLoader: DataLoaderWorker
) => {
  if (retro.teamHealthMeetingId || !getRetroTeamHealthStage(retro.phases)) return
  const check = await getOpenTeamHealthMeeting(retro.teamId, dataLoader)
  if (!check) return
  await getKysely()
    .updateTable('NewMeeting')
    .set({teamHealthMeetingId: check.id})
    .where('id', '=', retro.id)
    .where('teamHealthMeetingId', 'is', null)
    .execute()
  retro.teamHealthMeetingId = check.id
  dataLoader.get('newMeetings').clear(retro.id)
}

export default saveRetroTeamHealthMeeting
