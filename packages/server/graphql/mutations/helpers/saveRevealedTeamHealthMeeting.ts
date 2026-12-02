import type {TeamHealthMeeting} from '../../../postgres/types/Meeting'
import type {DataLoaderWorker} from '../../graphql'
import {pickOpenTeamHealthMeeting} from './getOpenTeamHealthMeeting'
import getRetroTeamHealthPhase from './getRetroTeamHealthPhase'
import saveRetroTeamHealthMeetingId from './saveRetroTeamHealthMeetingId'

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
  const retros = activeMeetings.filter((meeting) => {
    if (meeting.meetingType !== 'retrospective') return false
    const phase = getRetroTeamHealthPhase(meeting.phases)
    if (!phase || phase.teamHealthMeetingId) return false
    const [stage] = phase.stages
    return !!stage.startAt && !stage.isComplete
  })
  if (retros.length === 0) return
  await Promise.all(retros.map(({id, phases}) => saveRetroTeamHealthMeetingId(id, phases, checkId)))
  retros.forEach(({id}) => dataLoader.get('newMeetings').clear(id))
  dataLoader.get('activeMeetingsByTeamId').clear(teamId)
}

export default saveRevealedTeamHealthMeeting
