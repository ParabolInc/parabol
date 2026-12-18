import type {NowMeeting, NowTeam} from './getNowCards'
import isMeetingEndingSoon from './isMeetingEndingSoon'

interface EndingSoonMeetingsInput {
  teams: readonly NowTeam[]
  teamFilterIds: readonly string[] | null
}

const soonestFirst = (a: NowMeeting, b: NowMeeting) => {
  if (a.autoEndsAt === b.autoEndsAt) return a.createdAt > b.createdAt ? -1 : 1
  return (a.autoEndsAt ?? '') < (b.autoEndsAt ?? '') ? -1 : 1
}

const getEndingSoonMeetings = ({teams, teamFilterIds}: EndingSoonMeetingsInput) =>
  teams
    .flatMap((team) => team.activeMeetings)
    .filter(isMeetingEndingSoon)
    .filter((meeting) => !teamFilterIds || teamFilterIds.includes(meeting.teamId))
    .sort(soonestFirst)

export default getEndingSoonMeetings
