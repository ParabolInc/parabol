import type {
  MeetingTypeEnum,
  NewMeetingPhaseTypeEnum
} from '~/__generated__/MeetingCard_meeting.graphql'
import getDefaultIdlePicks, {type IdlePickCandidate} from '../getDefaultIdlePicks'

const phase = (
  phaseType: NewMeetingPhaseTypeEnum,
  stageIds: string[],
  completedStageIds: string[]
) => ({
  phaseType,
  stages: stageIds.map((id) => ({id, isComplete: completedStageIds.includes(id)}))
})
const checkIn = (
  id: string,
  idleDays: number,
  facilitatorStageId: string,
  completedStageIds: string[]
): IdlePickCandidate => ({
  id,
  idleDays,
  meetingType: 'action',
  facilitatorStageId,
  phases: [
    phase('checkin', ['icebreaker'], completedStageIds),
    phase('updates', ['update1'], completedStageIds),
    phase('firstcall', ['firstCall'], completedStageIds),
    phase('agendaitems', ['agenda1', 'agenda2'], completedStageIds),
    phase('lastcall', ['lastCall'], completedStageIds)
  ]
})
const stageIdsBeforeDiscuss = ['icebreaker', 'reviewTasks', 'reflect', 'group', 'vote']
const retro = (id: string, idleDays: number, hasReviewPastTasks: boolean): IdlePickCandidate => ({
  id,
  idleDays,
  meetingType: 'retrospective',
  facilitatorStageId: 'topic1',
  phases: [
    phase('checkin', ['icebreaker'], stageIdsBeforeDiscuss),
    ...(hasReviewPastTasks ? [phase('updates', ['reviewTasks'], stageIdsBeforeDiscuss)] : []),
    phase('reflect', ['reflect'], stageIdsBeforeDiscuss),
    phase('group', ['group'], stageIdsBeforeDiscuss),
    phase('vote', ['vote'], stageIdsBeforeDiscuss),
    phase('discuss', ['topic1', 'topic2'], stageIdsBeforeDiscuss)
  ]
})
const oneStageMeeting = (
  id: string,
  idleDays: number,
  meetingType: MeetingTypeEnum,
  phaseType: NewMeetingPhaseTypeEnum
): IdlePickCandidate => ({
  id,
  idleDays,
  meetingType,
  facilitatorStageId: 'stage1',
  phases: [phase(phaseType, ['stage1'], [])]
})
const picks = (pickedIds: string[], needsLookIds: string[]) => ({
  pickedIds: new Set(pickedIds),
  needsLookIds: new Set(needsLookIds)
})

test('picks every meeting idle 30 days or more, Team Health included', () => {
  const meetings = [
    oneStageMeeting('poker', 30, 'poker', 'SCOPE'),
    oneStageMeeting('standup', 45, 'teamPrompt', 'RESPONSES'),
    oneStageMeeting('health', 90, 'teamHealth', 'TEAM_HEALTH_INTRO'),
    retro('retro', 120, false)
  ]
  expect(getDefaultIdlePicks(meetings)).toEqual(picks(['poker', 'standup', 'health', 'retro'], []))
})

test('leaves a meeting idle under 30 days unpicked, and not for a look', () => {
  expect(getDefaultIdlePicks([oneStageMeeting('recent', 29, 'poker', 'SCOPE')])).toEqual(
    picks([], [])
  )
})

test('leaves a check-in that would clear its agenda for a look, and picks one still in Solo Updates', () => {
  const checkInOnAgenda = checkIn('onAgenda', 40, 'agenda1', ['icebreaker', 'update1', 'firstCall'])
  const checkInOnSoloUpdates = checkIn('onSoloUpdates', 40, 'update1', ['icebreaker'])
  expect(getDefaultIdlePicks([checkInOnAgenda, checkInOnSoloUpdates])).toEqual(
    picks(['onSoloUpdates'], ['onAgenda'])
  )
})

test('still leaves a check-in whose facilitator went back to Solo Updates', () => {
  const checkInBackOnSoloUpdates = checkIn('backOnSoloUpdates', 40, 'update1', [
    'icebreaker',
    'update1',
    'firstCall',
    'agenda1'
  ])
  expect(getDefaultIdlePicks([checkInBackOnSoloUpdates])).toEqual(picks([], ['backOnSoloUpdates']))
})

test('leaves a retro that would archive its team’s done tasks for a look, and picks one that would not (D37)', () => {
  expect(getDefaultIdlePicks([retro('archives', 40, true), retro('plain', 40, false)])).toEqual(
    picks(['plain'], ['archives'])
  )
})

test('leaves a meeting type this bundle does not know for a look', () => {
  const unknownTypeMeeting = {
    ...oneStageMeeting('brainstorm', 40, 'poker', 'SCOPE'),
    meetingType: 'brainstorm' as string as MeetingTypeEnum
  }
  expect(getDefaultIdlePicks([unknownTypeMeeting])).toEqual(picks([], ['brainstorm']))
})
