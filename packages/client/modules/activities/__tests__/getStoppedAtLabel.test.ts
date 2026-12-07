import type {NewMeetingPhaseTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'
import getStoppedAtLabel from '../getStoppedAtLabel'

const phase = (
  phaseType: NewMeetingPhaseTypeEnum,
  stageIds: string[],
  completedStageIds: string[] = []
) => ({
  phaseType,
  stages: stageIds.map((id) => ({id, isComplete: completedStageIds.includes(id)}))
})
const retroPhases = [
  phase('checkin', ['icebreaker'], ['icebreaker']),
  phase('reflect', ['reflect']),
  phase('group', ['group'])
]

test('names the phase the facilitator is on', () => {
  expect(getStoppedAtLabel({phases: retroPhases, facilitatorStageId: 'group'})).toBe('Group')
})

test('calls a standup’s phase Responses', () => {
  expect(
    getStoppedAtLabel({
      phases: [phase('RESPONSES', ['responses'])],
      facilitatorStageId: 'responses'
    })
  ).toBe('Responses')
})

test('uses the meeting’s own words for check-in and Team Health phases', () => {
  const checkInPhases = [phase('updates', ['update1']), phase('agendaitems', ['agenda1'])]
  expect(getStoppedAtLabel({phases: checkInPhases, facilitatorStageId: 'update1'})).toBe(
    'Solo Updates'
  )
  expect(getStoppedAtLabel({phases: checkInPhases, facilitatorStageId: 'agenda1'})).toBe(
    'Team Agenda'
  )
  const healthPhases = [
    phase('TEAM_HEALTH_INTRO', ['intro']),
    phase('TEAM_HEALTH_RESPONSE', ['question1'])
  ]
  expect(getStoppedAtLabel({phases: healthPhases, facilitatorStageId: 'intro'})).toBe('Welcome')
  expect(getStoppedAtLabel({phases: healthPhases, facilitatorStageId: 'question1'})).toBe('Respond')
})

test('falls back to how far the meeting got when the facilitator’s stage is gone', () => {
  expect(getStoppedAtLabel({phases: retroPhases, facilitatorStageId: 'gone'})).toBe('Reflect')
})

test('has no label for a phase the lookup does not name', () => {
  expect(
    getStoppedAtLabel({phases: [phase('lobby', ['lobby1'])], facilitatorStageId: 'lobby1'})
  ).toBeNull()
})

test('has no label for a meeting with no phases', () => {
  expect(getStoppedAtLabel({phases: [], facilitatorStageId: 'gone'})).toBeNull()
})
