import type {NowTeam} from '../getNowCards'
import {retroPhases} from './idleMeetingFixtures'

type TeamMeeting = NowTeam['activeMeetings'][number]
type TeamSeries = NowTeam['activeMeetingSeries'][number]

export const viewerId = 'viewer'
const meetingRefs = {MeetingCard_meeting: true, useSnacksForNewMeetings_meetings: true} as const
const seriesRefs = {MeetingSeriesGroupCard_series: true, ScheduledSeriesCard_series: true} as const

export const nowMeeting = (
  id: string,
  teamId: string,
  createdAt: string,
  seriesCancelledAt?: string | null
): TeamMeeting => ({
  id,
  teamId,
  createdAt,
  name: id,
  updatedAt: null,
  scheduledEndTime: null,
  autoEndsAt: null,
  endedAt: null,
  meetingType: 'retrospective',
  facilitatorStageId: 'topic1',
  phases: retroPhases(false),
  meetingSeries: seriesCancelledAt === undefined ? null : {cancelledAt: seriesCancelledAt},
  ' $fragmentSpreads': meetingRefs
})

export const nowSeries = (
  id: string,
  teamId: string,
  createdAt: string,
  fields: Partial<TeamSeries> = {}
): TeamSeries => ({
  id,
  teamId,
  createdAt,
  title: id,
  recurrenceRule: 'RRULE:FREQ=WEEKLY;BYDAY=MO',
  groupId: null,
  ownerUserId: viewerId,
  cancelledAt: null,
  mostRecentMeeting: null,
  groupSeries: [],
  ' $fragmentSpreads': seriesRefs,
  ...fields
})

export const nowTeam = (
  activeMeetings: TeamMeeting[],
  activeMeetingSeries: TeamSeries[]
): NowTeam => ({
  activeMeetings,
  activeMeetingSeries
})
