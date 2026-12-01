import type {NewMeetingPhaseTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'
import type {EndMeetingPhase} from '~/utils/meetings/getEndMeetingEffects'
import type {IdleRunMeeting} from '../idleEndRun'

export const phase = (
  phaseType: NewMeetingPhaseTypeEnum,
  stageIds: string[],
  completedStageIds: string[]
): EndMeetingPhase => ({
  phaseType,
  stages: stageIds.map((id) => ({id, isComplete: completedStageIds.includes(id)}))
})

export const checkInPhases = (completedStageIds: string[]): EndMeetingPhase[] => [
  phase('checkin', ['icebreaker'], completedStageIds),
  phase('updates', ['update1'], completedStageIds),
  phase('firstcall', ['firstCall'], completedStageIds),
  phase('agendaitems', ['agenda1', 'agenda2'], completedStageIds),
  phase('lastcall', ['lastCall'], completedStageIds)
]

const stageIdsBeforeDiscuss = ['icebreaker', 'reviewTasks', 'reflect', 'group', 'vote']

export const retroPhases = (hasReviewPastTasks: boolean): EndMeetingPhase[] => [
  phase('checkin', ['icebreaker'], stageIdsBeforeDiscuss),
  ...(hasReviewPastTasks ? [phase('updates', ['reviewTasks'], stageIdsBeforeDiscuss)] : []),
  phase('reflect', ['reflect'], stageIdsBeforeDiscuss),
  phase('group', ['group'], stageIdsBeforeDiscuss),
  phase('vote', ['vote'], stageIdsBeforeDiscuss),
  phase('discuss', ['topic1', 'topic2'], stageIdsBeforeDiscuss)
]

export const stageIdsBeforeAgenda = ['icebreaker', 'update1', 'firstCall']

export const idleRunMeeting = (id: string): IdleRunMeeting => ({
  id,
  name: `Retro ${id}`,
  meetingType: 'retrospective',
  teamId: 'alpha',
  teamName: 'Alpha'
})
