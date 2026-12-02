import getKysely from '../../../postgres/getKysely'
import type {TeamHealthMeeting} from '../../../postgres/types/Meeting'
import type {DataLoaderWorker} from '../../graphql'
import {pickOpenTeamHealthMeeting} from './getOpenTeamHealthMeeting'
import getRetroTeamHealthStage from './getRetroTeamHealthStage'

// a revealed check is no longer open, so the running retros showing it in their Team Health phase
// save it to keep its results. A retro yet to reach Team Health picks again when it gets there
const saveRevealedTeamHealthMeeting = async (
  check: TeamHealthMeeting,
  dataLoader: DataLoaderWorker
) => {
  const {id: checkId, teamId} = check
  const activeMeetings = await dataLoader.get('activeMeetingsByTeamId').load(teamId)
  const openMeetings = [...activeMeetings.filter(({id}) => id !== checkId), check]
  if (pickOpenTeamHealthMeeting(openMeetings)?.id !== checkId) return
  const retroIds = activeMeetings
    .filter((meeting) => {
      if (meeting.meetingType !== 'retrospective' || meeting.teamHealthMeetingId) return false
      const stage = getRetroTeamHealthStage(meeting.phases)
      return !!stage?.startAt && !stage.isComplete
    })
    .map(({id}) => id)
  if (retroIds.length === 0) return
  await getKysely()
    .updateTable('NewMeeting')
    .set({teamHealthMeetingId: checkId})
    .where('id', 'in', retroIds)
    .where('teamHealthMeetingId', 'is', null)
    .execute()
  retroIds.forEach((retroId) => dataLoader.get('newMeetings').clear(retroId))
  dataLoader.get('activeMeetingsByTeamId').clear(teamId)
}

export default saveRevealedTeamHealthMeeting
