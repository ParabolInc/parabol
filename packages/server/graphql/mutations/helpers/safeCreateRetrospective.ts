import MeetingRetrospective from '../../../database/types/MeetingRetrospective'
import generateUID from '../../../generateUID'
import type {MeetingTypeEnum, RetrospectiveMeeting} from '../../../postgres/types/Meeting'
import type {RetroMeetingPhase} from '../../../postgres/types/NewMeetingPhase'
import type {DataLoaderWorker} from '../../graphql'
import createNewMeetingPhases from './createNewMeetingPhases'
import getOpenTeamHealthMeeting from './getOpenTeamHealthMeeting'
import getRetroTeamHealthStage from './getRetroTeamHealthStage'
import insertNewMeeting from './insertNewMeeting'

const safeCreateRetrospective = async (
  meetingSettings: {
    teamId: string
    facilitatorUserId: string
    totalVotes: number
    maxVotesPerGroup: number
    disableAnonymity: boolean
    templateId: string
    videoMeetingURL?: string
    meetingSeriesId?: number
    scheduledEndTime?: Date | null
    name: string
  },
  dataLoader: DataLoaderWorker
) => {
  const {teamId, facilitatorUserId, name} = meetingSettings
  const meetingType: MeetingTypeEnum = 'retrospective'
  const meetingCount = await dataLoader.get('meetingCount').load({teamId, meetingType})

  const meetingId = generateUID()
  const [phases, inserts] = await createNewMeetingPhases<RetroMeetingPhase>(
    facilitatorUserId,
    teamId,
    meetingId,
    meetingCount,
    meetingType,
    dataLoader
  )
  // a retro with Team Health shows the check the team has open as it starts
  const openCheck = getRetroTeamHealthStage(phases)
    ? await getOpenTeamHealthMeeting(teamId, dataLoader)
    : null

  const meeting = new MeetingRetrospective({
    id: meetingId,
    meetingCount,
    phases,
    ...meetingSettings,
    name,
    teamHealthMeetingId: openCheck?.id ?? null
  }) as RetrospectiveMeeting
  try {
    await insertNewMeeting(meeting, inserts)
  } catch {
    // meeting already started
    return null
  }
  // looking up the open check cached the team's meetings from before this one
  dataLoader.get('activeMeetingsByTeamId').clear(teamId)
  return meeting
}

export default safeCreateRetrospective
