import type {
  MeetingTypeEnum,
  NewMeetingPhaseTypeEnum
} from '~/__generated__/MeetingCard_meeting.graphql'
import getDefaultIdlePicks, {type IdlePickCandidate} from '../getDefaultIdlePicks'
import {checkInPhases, phase, retroPhases, stageIdsBeforeAgenda} from './idleMeetingFixtures'

const checkIn = (
  id: string,
  facilitatorStageId: string,
  completedStageIds: string[]
): IdlePickCandidate => ({
  id,
  meetingType: 'action',
  facilitatorStageId,
  phases: checkInPhases(completedStageIds)
})
const retro = (id: string, hasReviewPastTasks: boolean): IdlePickCandidate => ({
  id,
  meetingType: 'retrospective',
  facilitatorStageId: 'topic1',
  phases: retroPhases(hasReviewPastTasks)
})
const oneStageMeeting = (
  id: string,
  meetingType: MeetingTypeEnum,
  phaseType: NewMeetingPhaseTypeEnum
): IdlePickCandidate => ({
  id,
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
    oneStageMeeting('poker', 'poker', 'SCOPE'),
    oneStageMeeting('standup', 'teamPrompt', 'RESPONSES'),
    oneStageMeeting('health', 'teamHealth', 'TEAM_HEALTH_INTRO'),
    retro('retro', false)
  ]
  expect(getDefaultIdlePicks(meetings)).toEqual(picks(['poker', 'standup', 'health', 'retro'], []))
})

test('leaves a check-in that would clear its agenda for a look, and picks one still in Solo Updates', () => {
  const checkInOnAgenda = checkIn('onAgenda', 'agenda1', stageIdsBeforeAgenda)
  const checkInOnSoloUpdates = checkIn('onSoloUpdates', 'update1', ['icebreaker'])
  expect(getDefaultIdlePicks([checkInOnAgenda, checkInOnSoloUpdates])).toEqual(
    picks(['onSoloUpdates'], ['onAgenda'])
  )
})

test('still leaves a check-in whose facilitator went back to Solo Updates', () => {
  const checkInBackOnSoloUpdates = checkIn('backOnSoloUpdates', 'update1', [
    ...stageIdsBeforeAgenda,
    'agenda1'
  ])
  expect(getDefaultIdlePicks([checkInBackOnSoloUpdates])).toEqual(picks([], ['backOnSoloUpdates']))
})

test('leaves a retro that would archive its team’s done tasks for a look, and picks one that would not (D37)', () => {
  expect(getDefaultIdlePicks([retro('archives', true), retro('plain', false)])).toEqual(
    picks(['plain'], ['archives'])
  )
})

test('leaves a meeting type this bundle does not know for a look', () => {
  const unknownTypeMeeting = {
    ...oneStageMeeting('brainstorm', 'poker', 'SCOPE'),
    meetingType: 'brainstorm' as string as MeetingTypeEnum
  }
  expect(getDefaultIdlePicks([unknownTypeMeeting])).toEqual(picks([], ['brainstorm']))
})
