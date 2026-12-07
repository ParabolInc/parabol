import type {AnyMeeting, TeamHealthMeeting} from '../../../postgres/types/Meeting'
import type {DataLoaderWorker} from '../../graphql'

const closesAt = ({scheduledEndTime}: {scheduledEndTime: Date | null}) =>
  scheduledEndTime?.getTime() ?? Number.POSITIVE_INFINITY

// the open check that closes soonest. Nothing stops a one-off running beside a series, so there can
// be two. Answers don't change the pick, so a retro showing a check doesn't switch as people answer
export const pickOpenTeamHealthMeeting = (meetings: AnyMeeting[]) => {
  const [soonestCheck] = meetings
    .filter((meeting): meeting is TeamHealthMeeting => meeting.meetingType === 'teamHealth')
    .sort((a, b) => closesAt(a) - closesAt(b) || a.createdAt.getTime() - b.createdAt.getTime())
  return soonestCheck ?? null
}

const getOpenTeamHealthMeeting = async (teamId: string, dataLoader: DataLoaderWorker) => {
  const activeMeetings = await dataLoader.get('activeMeetingsByTeamId').load(teamId)
  return pickOpenTeamHealthMeeting(activeMeetings)
}

export default getOpenTeamHealthMeeting
