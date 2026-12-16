import MeetingSeriesId from '../../../../client/shared/gqlIds/MeetingSeriesId'
import toTeamMemberId from '../../../../client/utils/relay/toTeamMemberId'
import {getUserId} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import isMeetingLocked from '../../types/helpers/isMeetingLocked'
import type {NewMeetingResolvers} from '../resolverTypes'

const NewMeeting: NewMeetingResolvers = {
  __resolveType: ({meetingType}) => {
    const resolveTypeLookup = {
      retrospective: 'RetrospectiveMeeting',
      action: 'ActionMeeting',
      poker: 'PokerMeeting',
      teamPrompt: 'TeamPromptMeeting',
      teamHealth: 'TeamHealthMeeting'
    } as const
    return resolveTypeLookup[meetingType as keyof typeof resolveTypeLookup]
  },
  createdByUser: ({createdBy}, _args, {dataLoader}) => {
    if (!createdBy) return null
    return dataLoader.get('users').loadNonNull(createdBy)
  },
  facilitator: ({facilitatorUserId, teamId}, _args, {dataLoader}) => {
    const teamMemberId = toTeamMemberId(teamId, facilitatorUserId!)
    return dataLoader.get('teamMembers').loadNonNull(teamMemberId)
  },
  locked: async ({endedAt, teamId}, _args, {dataLoader}) => {
    return isMeetingLocked(teamId, endedAt, dataLoader)
  },
  meetingSeriesId: ({meetingSeriesId}, _args, _context) => {
    if (meetingSeriesId) {
      return MeetingSeriesId.join(meetingSeriesId)
    }

    return null
  },
  meetingSeries: async ({meetingSeriesId}, _args, {dataLoader}) => {
    if (!meetingSeriesId) return null

    const series = await dataLoader.get('meetingSeries').load(meetingSeriesId)
    if (!series) {
      return null
    }

    return series
  },
  meetingMembers: ({id: meetingId}, _args, {dataLoader}) => {
    return dataLoader.get('meetingMembersByMeetingId').load(meetingId)
  },
  organization: async ({teamId}, _args, {dataLoader}) => {
    const team = await dataLoader.get('teams').loadNonNull(teamId)
    const {orgId} = team
    return dataLoader.get('organizations').loadNonNull(orgId)
  },
  phases: async ({phases, id: meetingId, teamId, endedAt}, _args, {dataLoader}) => {
    const locked = await isMeetingLocked(teamId, endedAt, dataLoader)

    const resolvedPhases = phases.map((phase) => ({
      ...phase,
      meetingId,
      teamId
    }))

    if (locked) {
      // make all stages non-navigable so even if the user removes the overlay they cannot see all meeting data
      return resolvedPhases.map((phase) => ({
        ...phase,
        stages: phase.stages.map((stage) => ({
          ...stage,
          isNavigable: false,
          isNavigableByFacilitator: false
        }))
      }))
    }
    return resolvedPhases
  },
  team: ({teamId}, _args, {dataLoader}) => dataLoader.get('teams').loadNonNull(teamId),
  viewerMeetingMember: async ({id: meetingId}, _args, {authToken, dataLoader}) => {
    const viewerId = getUserId(authToken)
    const meetingMemberId = toTeamMemberId(meetingId, viewerId)
    const meetingMember = await dataLoader.get('meetingMembers').load(meetingMemberId)
    return meetingMember || null
  },
  summaryPageId: ({summaryPageId}) =>
    summaryPageId ? CipherId.toClient(summaryPageId, 'page') : null,
  summaryPage: async ({summaryPageId}, _args, {dataLoader}) => {
    if (!summaryPageId) return null
    const summaryPage = await dataLoader.get('pages').load(summaryPageId)
    if (!summaryPage || summaryPage.deletedAt) return null
    return summaryPage
  }
}

export default NewMeeting
