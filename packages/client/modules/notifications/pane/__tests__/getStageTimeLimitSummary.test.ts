import getStageTimeLimitSummary, {
  type StageTimeLimitSummaryInput
} from '../getStageTimeLimitSummary'

const untimedStage = {
  isAsync: null,
  startAt: null,
  endAt: null,
  isComplete: false,
  readyUserIds: []
}
const checkinPhase = {
  phaseType: 'checkin' as const,
  stages: [
    {
      isAsync: null,
      startAt: '2026-12-04T09:45:00',
      endAt: '2026-12-04T09:50:00',
      isComplete: true,
      readyUserIds: []
    }
  ]
}
const openReflectPhase = {
  phaseType: 'reflect' as const,
  stages: [
    {
      isAsync: true,
      startAt: '2026-12-04T09:50:00',
      endAt: null,
      isComplete: false,
      readyUserIds: ['u2', 'u3', 'u4', 'u5', 'u6']
    }
  ]
}
const groupPhase = {phaseType: 'group' as const, stages: [untimedStage]}
const votePhase = {phaseType: 'vote' as const, stages: [untimedStage]}

const retroInput: StageTimeLimitSummaryInput = {
  meetingType: 'retrospective',
  phases: [checkinPhase, openReflectPhase, groupPhase, votePhase],
  notificationCreatedAt: '2026-12-04T10:00:05',
  reflectionCount: 28,
  facilitatorUserId: 'u1',
  meetingMemberUserIds: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7'],
  isMeetingEnded: false
}

const retroDetails = 'Reflect ended at 10:00 AM · 28 reflections · 5 of 6 teammates marked ready'

const finishedReflectStage = {
  ...openReflectPhase.stages[0]!,
  endAt: '2026-12-04T10:05:00',
  isComplete: true
}
const phasesAfterReflectFinished: StageTimeLimitSummaryInput['phases'] = [
  checkinPhase,
  {phaseType: 'reflect', stages: [finishedReflectStage]},
  {phaseType: 'group', stages: [{...untimedStage, startAt: '2026-12-04T10:05:00'}]},
  votePhase
]

test('names the ended stage, its time, the reflections and who is ready', () => {
  expect(getStageTimeLimitSummary(retroInput)).toEqual({
    details: retroDetails,
    nextPhaseLabel: 'Group'
  })
})

test('picks the stage that was running when the notification was sent', () => {
  const summary = getStageTimeLimitSummary({
    ...retroInput,
    phases: [
      checkinPhase,
      openReflectPhase,
      {
        phaseType: 'group',
        stages: [
          {
            isAsync: true,
            startAt: '2026-12-04T10:20:00',
            endAt: null,
            isComplete: false,
            readyUserIds: []
          }
        ]
      },
      votePhase
    ],
    notificationCreatedAt: '2026-12-04T10:00:00'
  })
  expect(summary.details).toBe(retroDetails)
  expect(summary.nextPhaseLabel).toBe('Group')
})

test('still names the stage after the facilitator moved on', () => {
  const summary = getStageTimeLimitSummary({...retroInput, phases: phasesAfterReflectFinished})
  expect(summary).toEqual({details: retroDetails, nextPhaseLabel: null})
})

test('names no earlier phase once the facilitator ended an expired time limit', () => {
  const summary = getStageTimeLimitSummary({
    ...retroInput,
    phases: phasesAfterReflectFinished,
    notificationCreatedAt: '2026-12-04T10:30:00'
  })
  expect(summary).toEqual({details: '', nextPhaseLabel: null})
})

test('speaks in the singular', () => {
  const summary = getStageTimeLimitSummary({
    ...retroInput,
    phases: [
      {
        phaseType: 'reflect',
        stages: [{...openReflectPhase.stages[0]!, readyUserIds: ['u2']}]
      },
      groupPhase
    ],
    reflectionCount: 1,
    meetingMemberUserIds: ['u1', 'u2']
  })
  expect(summary.details).toBe(
    'Reflect ended at 10:00 AM · 1 reflection · 1 of 1 teammate marked ready'
  )
})

test('counts as ready only teammates, never the facilitator or someone who is not a member', () => {
  const summary = getStageTimeLimitSummary({
    ...retroInput,
    phases: [
      {
        phaseType: 'reflect',
        stages: [{...openReflectPhase.stages[0]!, readyUserIds: ['u1', 'u2', 'u9']}]
      }
    ],
    meetingMemberUserIds: ['u1', 'u2', 'u3']
  })
  expect(summary.details).toBe(
    'Reflect ended at 10:00 AM · 28 reflections · 1 of 2 teammates marked ready'
  )
})

test('leaves out reflections outside a retro and the ready count with no teammates', () => {
  const summary = getStageTimeLimitSummary({
    ...retroInput,
    phases: [
      {
        phaseType: 'vote',
        stages: [
          {
            isAsync: true,
            startAt: '2026-12-04T09:30:00',
            endAt: null,
            isComplete: false,
            readyUserIds: []
          }
        ]
      }
    ],
    reflectionCount: null,
    meetingMemberUserIds: ['u1']
  })
  expect(summary.details).toBe('Vote ended at 10:00 AM')
})

test('leaves out the ready count in Sprint Poker, where no one marks ready', () => {
  const summary = getStageTimeLimitSummary({
    ...retroInput,
    meetingType: 'poker',
    phases: [
      {phaseType: 'SCOPE', stages: [{...untimedStage, isComplete: true}]},
      {
        phaseType: 'ESTIMATE',
        stages: [
          {
            isAsync: true,
            startAt: '2026-12-04T09:50:00',
            endAt: null,
            isComplete: false,
            readyUserIds: []
          },
          untimedStage
        ]
      }
    ],
    reflectionCount: null
  })
  expect(summary.details).toBe('Estimate ended at 10:00 AM')
})

const checkInInput: StageTimeLimitSummaryInput = {
  ...retroInput,
  meetingType: 'action',
  reflectionCount: null,
  meetingMemberUserIds: ['u1', 'u2', 'u3']
}
const timedUpdateStage = {
  isAsync: true,
  startAt: '2026-12-04T09:50:00',
  endAt: null,
  isComplete: false,
  readyUserIds: ['u2']
}
const firstCallPhase = {phaseType: 'firstcall' as const, stages: [untimedStage]}

test('names the latest-started stage when several timed stages had started', () => {
  const summary = getStageTimeLimitSummary({
    ...checkInInput,
    phases: [
      {
        phaseType: 'updates',
        stages: [
          {...timedUpdateStage, startAt: '2026-12-04T10:10:00'},
          {...timedUpdateStage, readyUserIds: ['u2', 'u3']}
        ]
      },
      firstCallPhase
    ],
    notificationCreatedAt: '2026-12-04T10:20:00'
  })
  expect(summary).toEqual({
    details: 'Solo Updates ended at 10:20 AM · 1 of 2 teammates marked ready',
    nextPhaseLabel: null
  })
})

test('suggests no next phase while the phase has stages left', () => {
  const firstUpdateSummary = getStageTimeLimitSummary({
    ...checkInInput,
    phases: [{phaseType: 'updates', stages: [timedUpdateStage, untimedStage]}, firstCallPhase]
  })
  expect(firstUpdateSummary).toEqual({
    details: 'Solo Updates ended at 10:00 AM · 1 of 2 teammates marked ready',
    nextPhaseLabel: null
  })
  const lastUpdateSummary = getStageTimeLimitSummary({
    ...checkInInput,
    phases: [
      {phaseType: 'updates', stages: [{...untimedStage, isComplete: true}, timedUpdateStage]},
      firstCallPhase
    ]
  })
  expect(lastUpdateSummary.nextPhaseLabel).toBe('First Call')
})

test('has nothing to add when no timed stage ended', () => {
  expect(
    getStageTimeLimitSummary({...retroInput, phases: [checkinPhase, groupPhase, votePhase]})
  ).toEqual({details: '', nextPhaseLabel: null})
})

test('suggests no next step once the stage is done, the meeting ended, or no phase follows', () => {
  const completedStageSummary = getStageTimeLimitSummary({
    ...retroInput,
    phases: [{phaseType: 'reflect', stages: [finishedReflectStage]}, groupPhase]
  })
  const endedMeetingSummary = getStageTimeLimitSummary({...retroInput, isMeetingEnded: true})
  const lastPhaseSummary = getStageTimeLimitSummary({
    ...retroInput,
    phases: [checkinPhase, openReflectPhase]
  })
  for (const summary of [completedStageSummary, endedMeetingSummary, lastPhaseSummary]) {
    expect(summary).toEqual({details: retroDetails, nextPhaseLabel: null})
  }
})
