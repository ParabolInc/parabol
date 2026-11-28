import type {
  MeetingTypeEnum,
  NewMeetingPhaseTypeEnum
} from '~/__generated__/MeetingCard_meeting.graphql'
import getEndMeetingEffects, {type EndMeetingPhase} from '../getEndMeetingEffects'

const makePhase = (
  phaseType: NewMeetingPhaseTypeEnum,
  stageIds: string[],
  completedStageIds: string[]
): EndMeetingPhase => ({
  phaseType,
  stages: stageIds.map((id) => ({id, isComplete: completedStageIds.includes(id)}))
})

const checkInPhases = (completedStageIds: string[], agendaStageIds = ['agendaItem']) => [
  makePhase('checkin', ['icebreaker'], completedStageIds),
  makePhase('updates', ['update1', 'update2'], completedStageIds),
  makePhase('firstcall', ['firstCall'], completedStageIds),
  makePhase('agendaitems', agendaStageIds, completedStageIds),
  makePhase('lastcall', ['lastCall'], completedStageIds)
]

const retroPhases = (completedStageIds: string[], hasReviewPastTasks: boolean) => [
  makePhase('checkin', ['icebreaker'], completedStageIds),
  ...(hasReviewPastTasks ? [makePhase('updates', ['reviewTasks'], completedStageIds)] : []),
  makePhase('reflect', ['reflect'], completedStageIds),
  makePhase('group', ['group'], completedStageIds),
  makePhase('vote', ['vote'], completedStageIds),
  makePhase('discuss', ['topic1', 'topic2', 'topic3'], completedStageIds)
]

const pokerPhases = (completedStageIds: string[]) => [
  makePhase('checkin', ['icebreaker'], completedStageIds),
  makePhase('SCOPE', ['scope'], completedStageIds),
  makePhase('ESTIMATE', ['story1', 'story2'], completedStageIds)
]

const stageIdsPastSoloUpdates = ['icebreaker', 'update1', 'update2']
const stageIdsBeforeVote = ['icebreaker', 'reviewTasks', 'reflect', 'group']

const earlyEndEffects = {isKill: true, archivesDoneTasks: false, clearsAgenda: false}
const checkInResetEffects = {isKill: false, archivesDoneTasks: true, clearsAgenda: true}
const retroArchiveEffects = {isKill: false, archivesDoneTasks: true, clearsAgenda: false}
const noTeamEffects = {isKill: false, archivesDoneTasks: false, clearsAgenda: false}

describe('getEndMeetingEffects', () => {
  test('a check-in ended before Solo Updates keeps the team as it is', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'action',
        phases: checkInPhases([]),
        facilitatorStageId: 'icebreaker'
      })
    ).toEqual(earlyEndEffects)
  })

  test('a check-in ended on its last Solo Updates stage keeps the team as it is', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'action',
        phases: checkInPhases(['icebreaker', 'update1']),
        facilitatorStageId: 'update2'
      })
    ).toEqual(earlyEndEffects)
  })

  test('a check-in ended past Solo Updates, in First Call, resets the team', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'action',
        phases: checkInPhases(stageIdsPastSoloUpdates),
        facilitatorStageId: 'firstCall'
      })
    ).toEqual(checkInResetEffects)
  })

  test('a check-in ended from its final Last Call stage with agenda items resets the team', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'action',
        phases: checkInPhases([...stageIdsPastSoloUpdates, 'firstCall', 'agendaItem']),
        facilitatorStageId: 'lastCall'
      })
    ).toEqual(checkInResetEffects)
  })

  test('a check-in with no agenda items ended from Last Call resets the team', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'action',
        phases: checkInPhases([...stageIdsPastSoloUpdates, 'firstCall'], []),
        facilitatorStageId: 'lastCall'
      })
    ).toEqual(checkInResetEffects)
  })

  test('a check-in whose facilitator navigated back into Solo Updates after First Call still resets the team', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'action',
        phases: checkInPhases([...stageIdsPastSoloUpdates, 'firstCall']),
        facilitatorStageId: 'update1'
      })
    ).toEqual(checkInResetEffects)
  })

  test('a facilitator stage id that matches no stage judges the phases as they are', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'action',
        phases: checkInPhases(stageIdsPastSoloUpdates),
        facilitatorStageId: 'removedStage'
      })
    ).toEqual(earlyEndEffects)
  })

  test('a retro with Review past tasks ended in Discuss archives done tasks', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'retrospective',
        phases: retroPhases([...stageIdsBeforeVote, 'vote'], true),
        facilitatorStageId: 'topic1'
      })
    ).toEqual(retroArchiveEffects)
  })

  test('a retro with Review past tasks ended on its last Discuss stage archives done tasks', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'retrospective',
        phases: retroPhases([...stageIdsBeforeVote, 'vote', 'topic1', 'topic2'], true),
        facilitatorStageId: 'topic3'
      })
    ).toEqual(retroArchiveEffects)
  })

  test('a retro with Review past tasks ended in Vote archives done tasks, because Discuss comes next', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'retrospective',
        phases: retroPhases(stageIdsBeforeVote, true),
        facilitatorStageId: 'vote'
      })
    ).toEqual(retroArchiveEffects)
  })

  test('a retro with Review past tasks ended in Group keeps done tasks', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'retrospective',
        phases: retroPhases(['icebreaker', 'reviewTasks', 'reflect'], true),
        facilitatorStageId: 'group'
      })
    ).toEqual(earlyEndEffects)
  })

  test.each<[string, string[], string]>([
    ['in Discuss', [...stageIdsBeforeVote, 'vote'], 'topic1'],
    ['on its last Discuss stage', [...stageIdsBeforeVote, 'vote', 'topic1', 'topic2'], 'topic3'],
    ['in Vote', stageIdsBeforeVote, 'vote']
  ])(
    'a retro without Review past tasks ended %s keeps done tasks',
    (_position, completedStageIds, facilitatorStageId) => {
      expect(
        getEndMeetingEffects({
          meetingType: 'retrospective',
          phases: retroPhases(completedStageIds, false),
          facilitatorStageId
        })
      ).toEqual(noTeamEffects)
    }
  )

  test('a poker meeting ended in its icebreaker is an early end', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'poker',
        phases: pokerPhases([]),
        facilitatorStageId: 'icebreaker'
      })
    ).toEqual(earlyEndEffects)
  })

  test('a poker meeting ended in Scope is not an early end, because Estimate comes next', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'poker',
        phases: pokerPhases(['icebreaker']),
        facilitatorStageId: 'scope'
      })
    ).toEqual(noTeamEffects)
  })

  test('a poker meeting ended while estimating is not an early end', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'poker',
        phases: pokerPhases(['icebreaker', 'scope']),
        facilitatorStageId: 'story1'
      })
    ).toEqual(noTeamEffects)
  })

  test('a poker meeting ended on its last story is not an early end', () => {
    expect(
      getEndMeetingEffects({
        meetingType: 'poker',
        phases: pokerPhases(['icebreaker', 'scope', 'story1']),
        facilitatorStageId: 'story2'
      })
    ).toEqual(noTeamEffects)
  })

  test.each<[MeetingTypeEnum, EndMeetingPhase[], string]>([
    ['teamPrompt', [makePhase('RESPONSES', ['response1'], [])], 'response1'],
    [
      'teamHealth',
      [
        makePhase('TEAM_HEALTH_INTRO', ['intro'], []),
        makePhase('TEAM_HEALTH_RESPONSE', ['question1'], []),
        makePhase('TEAM_HEALTH_RESULT', ['result1'], [])
      ],
      'intro'
    ]
  ])(
    'a %s meeting never archives done tasks or clears the agenda',
    (meetingType, phases, facilitatorStageId) => {
      expect(getEndMeetingEffects({meetingType, phases, facilitatorStageId})).toEqual(noTeamEffects)
    }
  )

  test('leaves the phases it is given unchanged', () => {
    const phases = checkInPhases(stageIdsPastSoloUpdates)
    phases.forEach((phase) => {
      phase.stages.forEach((stage) => Object.freeze(stage))
      Object.freeze(phase.stages)
      Object.freeze(phase)
    })
    expect(
      getEndMeetingEffects({
        meetingType: 'action',
        phases: Object.freeze(phases),
        facilitatorStageId: 'firstCall'
      })
    ).toEqual(checkInResetEffects)
    expect(phases[2]?.stages[0]?.isComplete).toBe(false)
  })
})
