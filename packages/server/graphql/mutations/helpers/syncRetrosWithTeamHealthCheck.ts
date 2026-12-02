import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import {getNewDataLoader} from '../../../dataloader/getNewDataLoader'
import publish from '../../../utils/publish'
import getRetroTeamHealthPhase from './getRetroTeamHealthPhase'

// when a check starts or reveals, the team's running retros that show it, or still show whichever
// check is open, are told to read theirs again. Teammates who never opened Team Health aren't members
// of the check, so the retro's own channel is how they hear. Detached from the caller, so it reads
// through a loader of its own
const syncRetrosWithTeamHealthCheck = async (teamHealthMeetingId: string) => {
  const dataLoader = getNewDataLoader('syncRetrosWithTeamHealthCheck')
  try {
    const teamHealthMeeting = await dataLoader.get('newMeetings').load(teamHealthMeetingId)
    if (!teamHealthMeeting) return
    const activeMeetings = await dataLoader
      .get('activeMeetingsByTeamId')
      .load(teamHealthMeeting.teamId)
    const retros = activeMeetings.filter((meeting) => {
      if (meeting.meetingType !== 'retrospective') return false
      const phase = getRetroTeamHealthPhase(meeting.phases)
      if (!phase) return false
      if (phase.teamHealthMeetingId) return phase.teamHealthMeetingId === teamHealthMeetingId
      return !phase.stages[0].isComplete
    })
    if (retros.length === 0) return
    const operationId = dataLoader.share()
    retros.forEach(({id: meetingId}) => {
      // no mutatorId: whoever started or ended the check gets no retro back from their own mutation
      publish(
        SubscriptionChannel.MEETING,
        meetingId,
        'RetroTeamHealthCheckPayload',
        {meetingId},
        {operationId}
      )
    })
  } finally {
    dataLoader.dispose()
  }
}

export default syncRetrosWithTeamHealthCheck
