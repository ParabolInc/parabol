import type {Timelineeventenum} from '../../../postgres/types/pg'
import type {TimelineEventResolvers} from '../resolverTypes'

const TIMELINE_EVENT_TYPENAMES = {
  createdTeam: 'TimelineEventTeamCreated',
  joinedParabol: 'TimelineEventJoinedParabol',
  retroComplete: 'TimelineEventCompletedRetroMeeting',
  actionComplete: 'TimelineEventCompletedActionMeeting',
  POKER_COMPLETE: 'TimelineEventPokerComplete',
  TEAM_PROMPT_COMPLETE: 'TimelineEventTeamPromptComplete',
  TEAM_HEALTH_COMPLETE: 'TimelineEventTeamHealthComplete'
} as const satisfies Record<Timelineeventenum, string>

export const timelineEventTypename = (type: Timelineeventenum) => TIMELINE_EVENT_TYPENAMES[type]

const TimelineEvent: TimelineEventResolvers = {
  __resolveType: ({type}) => timelineEventTypename(type),
  organization: ({orgId}, _args, {dataLoader}) => {
    return dataLoader.get('organizations').loadNonNull(orgId)
  },
  team: ({teamId}, _args, {dataLoader}) => {
    return dataLoader.get('teams').loadNonNull(teamId)
  },
  user: ({userId}, _args, {dataLoader}) => {
    return dataLoader.get('users').loadNonNull(userId)
  }
}

export default TimelineEvent
