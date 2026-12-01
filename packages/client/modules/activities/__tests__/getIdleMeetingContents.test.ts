import type {
  MeetingTypeEnum,
  NewMeetingPhaseTypeEnum
} from '~/__generated__/MeetingCard_meeting.graphql'
import getIdleMeetingContents, {type IdleContentsMeeting} from '../getIdleMeetingContents'

type StageFields = {id: string; isComplete?: boolean; taskId?: string; finalScore?: string | null}
const phase = (phaseType: NewMeetingPhaseTypeEnum, stages: StageFields[]) => ({
  phaseType,
  stages: stages.map((stage) => ({isComplete: false, ...stage}))
})
const completedStages = (...ids: string[]) => ids.map((id) => ({id, isComplete: true}))
const openStages = (...ids: string[]) => ids.map((id) => ({id}))
const emptyContents = {count: null, label: 'Nothing added', isEmpty: true, note: null}
const clearsAgendaNote = 'Ending it clears the agenda and archives done tasks'
const archivesDoneTasksNote = 'Ending it archives the team’s done tasks'
const reflectionGroupOf = (reflectionCount: number) => ({
  reflections: Array.from({length: reflectionCount}, (_, reflectionIndex) => ({
    id: `reflection${reflectionIndex}`
  }))
})

const retro = (
  facilitatorStageId: string,
  overrides: Partial<IdleContentsMeeting> = {}
): IdleContentsMeeting => ({
  meetingType: 'retrospective',
  facilitatorStageId,
  phases: [
    phase('reflect', openStages('reflect')),
    phase('group', openStages('group')),
    phase('vote', openStages('vote')),
    phase('discuss', openStages('topic1', 'topic2'))
  ],
  reflectionGroups: [],
  ...overrides
})
const discussingRetro = (topicStages: StageFields[], hasReviewPastTasks = false) =>
  retro('topicCurrent', {
    phases: [
      ...(hasReviewPastTasks ? [phase('updates', completedStages('reviewTasks'))] : []),
      phase('reflect', completedStages('reflect')),
      phase('group', completedStages('group')),
      phase('vote', completedStages('vote')),
      phase('discuss', topicStages)
    ]
  })
const poker = (estimateStages: StageFields[]): IdleContentsMeeting => ({
  meetingType: 'poker',
  facilitatorStageId: 'scope',
  phases: [phase('SCOPE', openStages('scope')), phase('ESTIMATE', estimateStages)]
})
const checkIn = (
  facilitatorStageId: string,
  agendaItemCount: number,
  completedStageIds: string[]
): IdleContentsMeeting => {
  const stage = (id: string) => ({id, isComplete: completedStageIds.includes(id)})
  return {
    meetingType: 'action',
    facilitatorStageId,
    phases: [
      phase('checkin', [stage('icebreaker')]),
      phase('updates', [stage('update1')]),
      phase('firstcall', [stage('firstCall')]),
      phase('agendaitems', [stage('agenda1')]),
      phase('lastcall', [stage('lastCall')])
    ],
    team: {
      agendaItems: Array.from({length: agendaItemCount}, (_, agendaItemIndex) => ({
        id: `agendaItem${agendaItemIndex}`
      }))
    }
  }
}
const stageIdsPastSoloUpdates = ['icebreaker', 'update1', 'firstCall']
const standup = (
  responseCount: number | undefined,
  teamMembersCount: number | null = 7
): IdleContentsMeeting => ({
  meetingType: 'teamPrompt',
  facilitatorStageId: 'responses',
  phases: [phase('RESPONSES', openStages('responses'))],
  responseCount,
  team: {teamMembersCount}
})
const healthCheck = (respondentCount: number): IdleContentsMeeting => ({
  meetingType: 'teamHealth',
  facilitatorStageId: 'intro',
  phases: [phase('TEAM_HEALTH_INTRO', openStages('intro'))],
  respondentCount,
  team: {teamMembersCount: 7},
  meetingMembers: []
})

test('counts reflections while a retro is in Reflect', () => {
  const reflectionGroups = [reflectionGroupOf(1), reflectionGroupOf(1), reflectionGroupOf(7)]
  expect(getIdleMeetingContents(retro('reflect', {reflectionGroups}))).toEqual({
    count: '9',
    label: 'reflections',
    isEmpty: false,
    note: null
  })
  const oneReflectionGroups = [reflectionGroupOf(1)]
  expect(
    getIdleMeetingContents(retro('reflect', {reflectionGroups: oneReflectionGroups})).label
  ).toBe('reflection')
})

test('counts groups with reflections in Group and Vote', () => {
  const reflectionGroups = [reflectionGroupOf(2), reflectionGroupOf(1), reflectionGroupOf(0)]
  expect(getIdleMeetingContents(retro('group', {reflectionGroups}))).toMatchObject({
    count: '2',
    label: 'groups'
  })
  expect(getIdleMeetingContents(retro('vote', {reflectionGroups}))).toMatchObject({
    count: '2',
    label: 'groups'
  })
})

test('counts topics discussed in Discuss', () => {
  const sixTopicStages = [
    ...completedStages('topic1', 'topic2', 'topic3'),
    ...openStages('topicCurrent', 'topic5', 'topic6')
  ]
  expect(getIdleMeetingContents(discussingRetro(sixTopicStages))).toEqual({
    count: '3 of 6',
    label: 'topics discussed',
    isEmpty: false,
    note: null
  })
  expect(
    getIdleMeetingContents(discussingRetro(openStages('topicCurrent', 'topic2')))
  ).toMatchObject({
    count: null,
    label: '2 topics, none discussed'
  })
})

test('says ending a retro with Review past tasks archives the team’s done tasks (D37)', () => {
  expect(getIdleMeetingContents(discussingRetro(openStages('topicCurrent'), true))).toEqual({
    count: null,
    label: '1 topic, none discussed',
    isEmpty: false,
    note: archivesDoneTasksNote
  })
})

test('counts a poker meeting’s stories, and those scored on every dimension', () => {
  const estimateStages = [
    {id: 'stage1', taskId: 'task1', finalScore: '3'},
    {id: 'stage2', taskId: 'task1', finalScore: '5'},
    {id: 'stage3', taskId: 'task2', finalScore: '8'},
    {id: 'stage4', taskId: 'task2', finalScore: null},
    {id: 'stage5', taskId: 'task3', finalScore: null}
  ]
  expect(getIdleMeetingContents(poker(estimateStages))).toEqual({
    count: '1 of 3',
    label: 'stories estimated',
    isEmpty: false,
    note: null
  })
  const unscoredStages = [
    {id: 'stage1', taskId: 'task1', finalScore: null},
    {id: 'stage2', taskId: 'task2', finalScore: null}
  ]
  expect(getIdleMeetingContents(poker(unscoredStages))).toMatchObject({
    count: null,
    label: '2 stories, none estimated'
  })
  expect(getIdleMeetingContents(poker(unscoredStages.slice(0, 1))).label).toBe(
    '1 story, none estimated'
  )
})

test('counts a check-in’s agenda, and says ending it clears the agenda, also once its facilitator went back', () => {
  expect(getIdleMeetingContents(checkIn('agenda1', 5, stageIdsPastSoloUpdates))).toEqual({
    count: '5',
    label: 'agenda items',
    isEmpty: false,
    note: clearsAgendaNote
  })
  expect(getIdleMeetingContents(checkIn('agenda1', 1, stageIdsPastSoloUpdates)).label).toBe(
    'agenda item'
  )
  const checkInBackOnSoloUpdates = checkIn('update1', 2, [...stageIdsPastSoloUpdates, 'agenda1'])
  expect(getIdleMeetingContents(checkInBackOnSoloUpdates)).toEqual({
    count: '2',
    label: 'agenda items',
    isEmpty: false,
    note: clearsAgendaNote
  })
})

test('counts a standup’s responses out of the team, as its card does (answer 1)', () => {
  expect(getIdleMeetingContents(standup(2))).toEqual({
    count: '2 of 7',
    label: 'responded',
    isEmpty: false,
    note: null
  })
  expect(getIdleMeetingContents(standup(9))).toMatchObject({count: '9 of 9', label: 'responded'})
})

test('counts a Team Health check’s respondents out of those expected', () => {
  expect(getIdleMeetingContents(healthCheck(4))).toEqual({
    count: '4 of 7',
    label: 'responded',
    isEmpty: false,
    note: null
  })
})

test('says Nothing added for an empty meeting of each type, or one missing its counts', () => {
  expect(getIdleMeetingContents(retro('reflect'))).toEqual(emptyContents)
  expect(getIdleMeetingContents(poker([]))).toEqual(emptyContents)
  expect(getIdleMeetingContents(checkIn('icebreaker', 0, []))).toEqual(emptyContents)
  expect(getIdleMeetingContents(standup(0))).toEqual(emptyContents)
  expect(getIdleMeetingContents(standup(undefined))).toEqual(emptyContents)
  expect(getIdleMeetingContents(standup(2, null))).toEqual(emptyContents)
  expect(getIdleMeetingContents(healthCheck(0))).toEqual(emptyContents)
})

test('still notes what ending does when the meeting is empty', () => {
  expect(getIdleMeetingContents(checkIn('agenda1', 0, stageIdsPastSoloUpdates))).toEqual({
    ...emptyContents,
    note: clearsAgendaNote
  })
  expect(getIdleMeetingContents(discussingRetro([], true))).toEqual({
    ...emptyContents,
    note: archivesDoneTasksNote
  })
})

test('shows a meeting type this bundle does not know as Nothing added, with no note', () => {
  const unknownTypeMeeting = {...standup(3), meetingType: 'brainstorm' as string as MeetingTypeEnum}
  expect(getIdleMeetingContents(unknownTypeMeeting)).toEqual(emptyContents)
})
