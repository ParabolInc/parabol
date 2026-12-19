import {type RawBuilder, sql} from 'kysely'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import touchMeetingActivityWithLoader from '../graphql/mutations/helpers/touchMeetingActivity'
import getKysely from '../postgres/getKysely'
import type {NewMeetingPhase} from '../postgres/types/NewMeetingPhase.d'
import getPhase from '../utils/getPhase'
import getPubSub from '../utils/getPubSub'
import {Logger} from '../utils/Logger'
import {addTeammate, getSocketToken, sendPublic, signUp, subscribeToNotifications} from './common'
import {waitForSubscriptionPayload} from './notificationFixtures'

afterAll(async () => {
  const pubSub = getPubSub()
  pubSub.destroy()
  await Promise.all([pubSub.publisher.quit(), pubSub.subscriber.quit(), getKysely().destroy()])
})

const touchMeetingActivity = async (meetingId: string) => {
  const dataLoader = getNewDataLoader('touchMeetingActivityTest')
  try {
    return await touchMeetingActivityWithLoader(dataLoader, meetingId)
  } finally {
    dataLoader.dispose()
  }
}

type Viewer = {teamId: string; userId: string; cookie: string}
type Scenario = (
  viewer: Viewer
) => Promise<{meetingId: string; act: () => Promise<{errors?: unknown}>}>

const daysAgo = (days: number) => sql<Date>`now() - ${days}::int * interval '1 day'`
const daysFromNow = (days: number) => sql<Date>`now() + ${days}::int * interval '1 day'`
const minutesAgo = (minutes: number) => sql<Date>`now() - ${minutes}::int * interval '1 minute'`

const paragraph = (text: string) =>
  JSON.stringify({type: 'doc', content: [{type: 'paragraph', content: [{type: 'text', text}]}]})

const seedIdleClock = (
  meetingId: string,
  clock: {lastActivityAt: RawBuilder<Date>; autoEndsAt: RawBuilder<Date> | null}
) => getKysely().updateTable('NewMeeting').set(clock).where('id', '=', meetingId).execute()

const idleDays = async (meetingId: string) => {
  const {days} = await getKysely()
    .selectFrom('NewMeeting')
    .select(sql<string>`floor(extract(epoch from now() - "lastActivityAt") / 86400)`.as('days'))
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()
  return Number(days)
}

const idleSeconds = async (meetingId: string) => {
  const {seconds} = await getKysely()
    .selectFrom('NewMeeting')
    .select(sql<string>`floor(extract(epoch from now() - "lastActivityAt"))`.as('seconds'))
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()
  return Number(seconds)
}

const getRowVersion = async (meetingId: string) => {
  const {rowVersion} = await getKysely()
    .selectFrom('NewMeeting')
    .select(sql<string>`xmin::text`.as('rowVersion'))
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()
  return rowVersion
}

const getAutoEndsAt = async (meetingId: string) => {
  const {autoEndsAt} = await getKysely()
    .selectFrom('NewMeeting')
    .select('autoEndsAt')
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()
  return autoEndsAt
}

const send = async (viewer: Viewer, query: string, variables: Record<string, unknown>) => {
  const res = await sendPublic({query, variables, cookie: viewer.cookie})
  expect(res.errors).toBeUndefined()
  return res.data
}

const START_RETRO = `
  mutation StartRetrospective($teamId: ID!) {
    startRetrospective(teamId: $teamId) {
      meeting {
        id
        phases {
          phaseType
          stages {
            id
          }
          ... on ReflectPhase {
            reflectPrompts {
              id
            }
          }
        }
      }
    }
  }
`

const startRetro = async (viewer: Viewer) => {
  const data = await send(viewer, START_RETRO, {teamId: viewer.teamId})
  const {id, phases} = data.startRetrospective.meeting
  const phaseOf = (phaseType: string) =>
    phases.find((phase: {phaseType: string}) => phase.phaseType === phaseType)
  return {
    meetingId: id as string,
    promptId: phaseOf('reflect').reflectPrompts[0].id as string,
    checkInStageId: phaseOf('checkin').stages[0].id as string,
    reflectStageId: phaseOf('reflect').stages[0].id as string,
    teamHealthStageId: phaseOf('TEAM_HEALTH')?.stages[0].id as string
  }
}

const CREATE_REFLECTION = `
  mutation CreateReflection($input: CreateReflectionInput!) {
    createReflection(input: $input) {
      reflectionId
    }
  }
`

const createReflection = (viewer: Viewer, meetingId: string, promptId: string) =>
  sendPublic({
    query: CREATE_REFLECTION,
    variables: {input: {content: paragraph('Deploys are slow'), meetingId, promptId, sortOrder: 0}},
    cookie: viewer.cookie
  })

const VOTE = `
  mutation VoteForReflectionGroup($reflectionGroupId: ID!) {
    voteForReflectionGroup(reflectionGroupId: $reflectionGroupId) {
      reflectionGroup {
        id
      }
    }
  }
`

const CREATE_TASK = `
  mutation CreateTask($newTask: CreateTaskInput!) {
    createTask(newTask: $newTask) {
      task {
        id
      }
    }
  }
`

const createTask = (viewer: Viewer, meetingId?: string) =>
  sendPublic({
    query: CREATE_TASK,
    variables: {
      newTask: {status: 'active', teamId: viewer.teamId, userId: viewer.userId, meetingId}
    },
    cookie: viewer.cookie
  })

const START_TEAM_PROMPT = `
  mutation StartTeamPrompt($teamId: ID!) {
    startTeamPrompt(teamId: $teamId) {
      meeting {
        id
        prompts {
          id
        }
      }
    }
  }
`

const startStandup = async (viewer: Viewer) => {
  const data = await send(viewer, START_TEAM_PROMPT, {teamId: viewer.teamId})
  const {id, prompts} = data.startTeamPrompt.meeting
  return {meetingId: id as string, promptId: prompts[0].id as string}
}

const UPSERT_RESPONSE = `
  mutation UpsertTeamPromptResponse($meetingId: ID!, $promptId: ID!, $content: String!) {
    upsertTeamPromptResponse(meetingId: $meetingId, promptId: $promptId, content: $content) {
      teamPromptResponse {
        id
      }
    }
  }
`

const ADD_COMMENT = `
  mutation AddComment($comment: AddCommentInput!) {
    addComment(comment: $comment) {
      comment {
        id
      }
    }
  }
`

const JOIN_MEETING = `
  mutation JoinMeeting($meetingId: ID!) {
    joinMeeting(meetingId: $meetingId) {
      meetingId
    }
  }
`

const START_SPRINT_POKER = `
  mutation StartSprintPoker($teamId: ID!) {
    startSprintPoker(teamId: $teamId) {
      meetingId
    }
  }
`

const UPDATE_POKER_SCOPE = `
  mutation UpdatePokerScope($meetingId: ID!, $updates: [UpdatePokerScopeItemInput!]!) {
    updatePokerScope(meetingId: $meetingId, updates: $updates) {
      newStages {
        id
        dimensionRef {
          name
          scale {
            values {
              label
            }
          }
        }
      }
    }
  }
`

const VOTE_FOR_POKER_STORY = `
  mutation VoteForPokerStory($meetingId: ID!, $stageId: ID!, $score: String) {
    voteForPokerStory(meetingId: $meetingId, stageId: $stageId, score: $score) {
      __typename
    }
  }
`

const UPDATE_REFLECTION_CONTENT = `
  mutation UpdateReflectionContent($reflectionId: ID!, $content: String!) {
    updateReflectionContent(reflectionId: $reflectionId, content: $content) {
      __typename
    }
  }
`

const REMOVE_REFLECTION = `
  mutation RemoveReflection($reflectionId: ID!) {
    removeReflection(reflectionId: $reflectionId) {
      __typename
    }
  }
`

const END_DRAGGING_REFLECTION = `
  mutation EndDraggingReflection(
    $reflectionId: ID!
    $dropTargetType: DragReflectionDropTargetTypeEnum
    $dropTargetId: ID
    $dragId: ID
  ) {
    endDraggingReflection(
      reflectionId: $reflectionId
      dropTargetType: $dropTargetType
      dropTargetId: $dropTargetId
      dragId: $dragId
    ) {
      __typename
    }
  }
`

const UNGROUP_REFLECTION = `
  mutation UngroupReflection($reflectionId: ID) {
    ungroupReflection(reflectionId: $reflectionId) {
      __typename
    }
  }
`

const RESET_REFLECTION_GROUPS = `
  mutation ResetReflectionGroups($meetingId: ID!) {
    resetReflectionGroups(meetingId: $meetingId) {
      __typename
    }
  }
`

const UPDATE_REFLECTION_GROUP_TITLE = `
  mutation UpdateReflectionGroupTitle($reflectionGroupId: ID!, $title: String!) {
    updateReflectionGroupTitle(reflectionGroupId: $reflectionGroupId, title: $title) {
      __typename
    }
  }
`

const RENAME_MEETING = `
  mutation RenameMeeting($meetingId: ID!, $name: String!) {
    renameMeeting(meetingId: $meetingId, name: $name) {
      __typename
    }
  }
`

const UPDATE_RETRO_MAX_VOTES = `
  mutation UpdateRetroMaxVotes($meetingId: ID!, $totalVotes: PositiveInt!, $maxVotesPerGroup: PositiveInt!) {
    updateRetroMaxVotes(
      meetingId: $meetingId
      totalVotes: $totalVotes
      maxVotesPerGroup: $maxVotesPerGroup
    ) {
      __typename
    }
  }
`

const SET_PHASE_FOCUS = `
  mutation SetPhaseFocus($meetingId: ID!, $focusedPromptId: ID) {
    setPhaseFocus(meetingId: $meetingId, focusedPromptId: $focusedPromptId) {
      __typename
    }
  }
`

const START_STANDALONE_TEAM_HEALTH = `
  mutation StartTeamHealth($teamIds: [ID!]!, $templateId: ID!) {
    startTeamHealth(teamIds: $teamIds, templateId: $templateId) {
      meetings {
        id
        phases {
          phaseType
          stages {
            id
          }
        }
      }
    }
  }
`

const SET_TEAM_HEALTH_SPECTATE = `
  mutation SetTeamHealthSpectate($meetingId: ID!, $isSpectating: Boolean!) {
    setTeamHealthSpectate(meetingId: $meetingId, isSpectating: $isSpectating) {
      __typename
    }
  }
`

const SET_TEAM_HEALTH_RESPONSE = `
  mutation SetTeamHealthResponse($meetingId: ID!, $stageId: ID!, $score: PositiveInt) {
    setTeamHealthResponse(meetingId: $meetingId, stageId: $stageId, score: $score, isAnonymous: false) {
      __typename
    }
  }
`

const SET_TASK_ESTIMATE = `
  mutation SetTaskEstimate($taskEstimate: TaskEstimateInput!) {
    setTaskEstimate(taskEstimate: $taskEstimate) {
      stage {
        id
      }
    }
  }
`

const ENABLE_TEAM_HEALTH_SETTING = `
  mutation EnableTeamHealth($settingsId: ID!) {
    setMeetingSettings(settingsId: $settingsId, teamHealthEnabled: true) {
      settings {
        id
      }
    }
  }
`

const RETRO_SETTINGS = `
  query RetroSettings($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        meetingSettings(meetingType: retrospective) {
          id
        }
      }
    }
  }
`

const SET_TEAM_HEALTH_VOTE = `
  mutation SetTeamHealthVote($meetingId: ID!, $stageId: ID!, $label: String!) {
    setTeamHealthVote(meetingId: $meetingId, stageId: $stageId, label: $label) {
      meetingId
    }
  }
`

const NAVIGATE_MEETING = `
  mutation NavigateMeeting($meetingId: ID!, $completedStageId: ID, $facilitatorStageId: ID) {
    navigateMeeting(
      meetingId: $meetingId
      completedStageId: $completedStageId
      facilitatorStageId: $facilitatorStageId
    ) {
      meetingId
    }
  }
`

const reflectionScenario: Scenario = async (viewer) => {
  const {meetingId, promptId} = await startRetro(viewer)
  return {meetingId, act: () => createReflection(viewer, meetingId, promptId)}
}

const voteScenario: Scenario = async (viewer) => {
  const {meetingId, promptId} = await startRetro(viewer)
  await createReflection(viewer, meetingId, promptId)
  const {id: reflectionGroupId} = await getKysely()
    .selectFrom('RetroReflectionGroup')
    .select('id')
    .where('meetingId', '=', meetingId)
    .executeTakeFirstOrThrow()
  return {
    meetingId,
    act: () => sendPublic({query: VOTE, variables: {reflectionGroupId}, cookie: viewer.cookie})
  }
}

const taskScenario: Scenario = async (viewer) => {
  const {meetingId} = await startRetro(viewer)
  return {meetingId, act: () => createTask(viewer, meetingId)}
}

const commentScenario: Scenario = async (viewer) => {
  const {meetingId} = await startStandup(viewer)
  const {id: discussionId} = await getKysely()
    .selectFrom('Discussion')
    .select('id')
    .where('meetingId', '=', meetingId)
    .executeTakeFirstOrThrow()
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: ADD_COMMENT,
        variables: {comment: {content: paragraph('Nice work'), discussionId, threadSortOrder: 0}},
        cookie: viewer.cookie
      })
  }
}

const startPoker = async (viewer: Viewer) => {
  const [started, created] = await Promise.all([
    send(viewer, START_SPRINT_POKER, {teamId: viewer.teamId}),
    createTask(viewer)
  ])
  return {
    meetingId: started.startSprintPoker.meetingId as string,
    taskId: created.data.createTask.task.id as string
  }
}

const pokerScopeUpdates = (taskId: string) => [
  {service: 'PARABOL', serviceTaskId: taskId, action: 'ADD'}
]

const startPokerWithScopedStory = async (viewer: Viewer) => {
  const {meetingId, taskId} = await startPoker(viewer)
  const scoped = await send(viewer, UPDATE_POKER_SCOPE, {
    meetingId,
    updates: pokerScopeUpdates(taskId)
  })
  const [stage] = scoped.updatePokerScope.newStages
  return {
    meetingId,
    taskId,
    stageId: stage.id as string,
    dimensionName: stage.dimensionRef.name as string,
    firstScoreLabel: stage.dimensionRef.scale.values[0].label as string
  }
}

const estimateScenario: Scenario = async (viewer) => {
  const {meetingId, taskId, dimensionName} = await startPokerWithScopedStory(viewer)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: SET_TASK_ESTIMATE,
        variables: {taskEstimate: {taskId, meetingId, dimensionName, value: '3'}},
        cookie: viewer.cookie
      })
  }
}

const pokerScopeScenario: Scenario = async (viewer) => {
  const {meetingId, taskId} = await startPoker(viewer)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: UPDATE_POKER_SCOPE,
        variables: {meetingId, updates: pokerScopeUpdates(taskId)},
        cookie: viewer.cookie
      })
  }
}

const SCHEDULE_RETRO = `
  mutation ScheduleRetro($meetingId: ID!, $rrule: RRule!) {
    updateRecurrenceSettings(meetingId: $meetingId, rrule: $rrule) {
      meeting { meetingSeries { id } }
    }
  }
`

const weeklySchedule = 'DTSTART;TZID=UTC:20260105T120000\nRRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=MO'

const scheduleScenario: Scenario = async (viewer) => {
  const {meetingId} = await startRetro(viewer)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: SCHEDULE_RETRO,
        variables: {meetingId, rrule: weeklySchedule},
        cookie: viewer.cookie
      })
  }
}

const rescheduleScenario: Scenario = async (viewer) => {
  const {meetingId} = await startRetro(viewer)
  const data = await send(viewer, SCHEDULE_RETRO, {meetingId, rrule: weeklySchedule})
  const meetingSeriesId = data.updateRecurrenceSettings.meeting.meetingSeries.id
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: `mutation RescheduleRetro($meetingSeriesId: ID!, $rrule: RRule!) {
          updateMeetingSeries(meetingSeriesId: $meetingSeriesId, rrule: $rrule) {
            meetingSeries { id }
          }
        }`,
        variables: {meetingSeriesId, rrule: weeklySchedule.replace('INTERVAL=1', 'INTERVAL=2')},
        cookie: viewer.cookie
      })
  }
}

const pokerVoteScenario: Scenario = async (viewer) => {
  const {meetingId, stageId, firstScoreLabel} = await startPokerWithScopedStory(viewer)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: VOTE_FOR_POKER_STORY,
        variables: {meetingId, stageId, score: firstScoreLabel},
        cookie: viewer.cookie
      })
  }
}

const pokerRevealScenario: Scenario = async (viewer) => {
  const {meetingId, stageId, firstScoreLabel} = await startPokerWithScopedStory(viewer)
  await send(viewer, VOTE_FOR_POKER_STORY, {meetingId, stageId, score: firstScoreLabel})
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: `mutation RevealPokerVotes($meetingId: ID!, $stageId: ID!) {
          pokerRevealVotes(meetingId: $meetingId, stageId: $stageId) { __typename }
        }`,
        variables: {meetingId, stageId},
        cookie: viewer.cookie
      })
  }
}

const standupResponseScenario: Scenario = async (viewer) => {
  const {meetingId, promptId} = await startStandup(viewer)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: UPSERT_RESPONSE,
        variables: {meetingId, promptId, content: paragraph('Shipped it')},
        cookie: viewer.cookie
      })
  }
}

const PULSE_LABELS = ['Great', 'Fine', 'Rough']

const startRetroWithTeamHealth = async (viewer: Viewer) => {
  const settings = await send(viewer, RETRO_SETTINGS, {teamId: viewer.teamId})
  await send(viewer, ENABLE_TEAM_HEALTH_SETTING, {
    settingsId: settings.viewer.team.meetingSettings.id
  })
  return startRetro(viewer)
}

const teamHealthRevealScenario: Scenario = async (viewer) => {
  const {meetingId, teamHealthStageId} = await startRetroWithTeamHealth(viewer)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: `mutation RevealHealthVotes($meetingId: ID!, $stageId: ID!) {
          revealTeamHealthVotes(meetingId: $meetingId, stageId: $stageId) { __typename }
        }`,
        variables: {meetingId, stageId: teamHealthStageId},
        cookie: viewer.cookie
      })
  }
}

const teamHealthVoteScenario: Scenario = async (viewer) => {
  const {meetingId, teamHealthStageId} = await startRetroWithTeamHealth(viewer)
  const {phases} = await getKysely()
    .selectFrom('NewMeeting')
    .select(({fn}) => fn<NewMeetingPhase[]>('to_json', ['phases']).as('phases'))
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()
  getPhase(phases, 'TEAM_HEALTH').stages[0].labels = PULSE_LABELS
  await getKysely()
    .updateTable('NewMeeting')
    .set({phases: JSON.stringify(phases)})
    .where('id', '=', meetingId)
    .execute()
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: SET_TEAM_HEALTH_VOTE,
        variables: {meetingId, stageId: teamHealthStageId, label: PULSE_LABELS[0]},
        cookie: viewer.cookie
      })
  }
}

const navigateScenario: Scenario = async (viewer) => {
  const {meetingId, checkInStageId, reflectStageId} = await startRetro(viewer)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: NAVIGATE_MEETING,
        variables: {
          meetingId,
          completedStageId: checkInStageId,
          facilitatorStageId: reflectStageId
        },
        cookie: viewer.cookie
      })
  }
}

const startRetroWithReflections = async (viewer: Viewer, reflectionCount: number) => {
  const retro = await startRetro(viewer)
  const reflectionIds: string[] = []
  for (let count = 0; count < reflectionCount; count++) {
    const created = await createReflection(viewer, retro.meetingId, retro.promptId)
    reflectionIds.push(created.data.createReflection.reflectionId as string)
  }
  return {...retro, reflectionIds}
}

const getReflectionGroupId = async (reflectionId: string) => {
  const {reflectionGroupId} = await getKysely()
    .selectFrom('RetroReflection')
    .select('reflectionGroupId')
    .where('id', '=', reflectionId)
    .executeTakeFirstOrThrow()
  return reflectionGroupId
}

const groupReflections = async (
  viewer: Viewer,
  draggedReflectionId: string,
  targetReflectionId: string
) =>
  sendPublic({
    query: END_DRAGGING_REFLECTION,
    variables: {
      reflectionId: draggedReflectionId,
      dropTargetType: 'REFLECTION_GROUP',
      dropTargetId: await getReflectionGroupId(targetReflectionId),
      dragId: 'drag'
    },
    cookie: viewer.cookie
  })

const reflectionEditScenario: Scenario = async (viewer) => {
  const {meetingId, reflectionIds} = await startRetroWithReflections(viewer, 1)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: UPDATE_REFLECTION_CONTENT,
        variables: {
          reflectionId: reflectionIds[0],
          content: paragraph('Deploys are painfully slow')
        },
        cookie: viewer.cookie
      })
  }
}

const reflectionRemovalScenario: Scenario = async (viewer) => {
  const {meetingId, reflectionIds} = await startRetroWithReflections(viewer, 1)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: REMOVE_REFLECTION,
        variables: {reflectionId: reflectionIds[0]},
        cookie: viewer.cookie
      })
  }
}

const reflectionDropScenario: Scenario = async (viewer) => {
  const {meetingId, reflectionIds} = await startRetroWithReflections(viewer, 2)
  const [draggedReflectionId, targetReflectionId] = reflectionIds
  const reflectionGroupId = await getReflectionGroupId(targetReflectionId!)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: END_DRAGGING_REFLECTION,
        variables: {
          reflectionId: draggedReflectionId,
          dropTargetType: 'REFLECTION_GROUP',
          dropTargetId: reflectionGroupId,
          dragId: 'drag'
        },
        cookie: viewer.cookie
      })
  }
}

const reflectionUngroupScenario: Scenario = async (viewer) => {
  const {meetingId, reflectionIds} = await startRetroWithReflections(viewer, 2)
  const [draggedReflectionId, targetReflectionId] = reflectionIds
  await groupReflections(viewer, draggedReflectionId!, targetReflectionId!)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: UNGROUP_REFLECTION,
        variables: {reflectionId: draggedReflectionId},
        cookie: viewer.cookie
      })
  }
}

const reflectionGroupsResetScenario: Scenario = async (viewer) => {
  const {meetingId} = await startRetro(viewer)
  await getKysely()
    .updateTable('NewMeeting')
    .set({resetReflectionGroups: JSON.stringify([])})
    .where('id', '=', meetingId)
    .execute()
  return {
    meetingId,
    act: () =>
      sendPublic({query: RESET_REFLECTION_GROUPS, variables: {meetingId}, cookie: viewer.cookie})
  }
}

const groupTitleScenario: Scenario = async (viewer) => {
  const {meetingId, reflectionIds} = await startRetroWithReflections(viewer, 1)
  const reflectionGroupId = await getReflectionGroupId(reflectionIds[0]!)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: UPDATE_REFLECTION_GROUP_TITLE,
        variables: {reflectionGroupId, title: 'Slow deploys'},
        cookie: viewer.cookie
      })
  }
}

const renameScenario: Scenario = async (viewer) => {
  const {meetingId} = await startRetro(viewer)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: RENAME_MEETING,
        variables: {meetingId, name: 'Sprint 42 retro'},
        cookie: viewer.cookie
      })
  }
}

const maxVotesScenario: Scenario = async (viewer) => {
  const {meetingId} = await startRetro(viewer)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: UPDATE_RETRO_MAX_VOTES,
        variables: {meetingId, totalVotes: 4, maxVotesPerGroup: 2},
        cookie: viewer.cookie
      })
  }
}

const phaseFocusScenario: Scenario = async (viewer) => {
  const {meetingId, promptId} = await startRetro(viewer)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: SET_PHASE_FOCUS,
        variables: {meetingId, focusedPromptId: promptId},
        cookie: viewer.cookie
      })
  }
}

const teamHealthResponseScenario: Scenario = async (viewer) => {
  const started = await send(viewer, START_STANDALONE_TEAM_HEALTH, {
    teamIds: [viewer.teamId],
    templateId: 'googleProjectAristotleTemplate'
  })
  const {id: meetingId, phases} = started.startTeamHealth.meetings[0]
  const [firstQuestionStage] = phases.find(
    (phase: {phaseType: string}) => phase.phaseType === 'TEAM_HEALTH_RESPONSE'
  ).stages
  await send(viewer, SET_TEAM_HEALTH_SPECTATE, {meetingId, isSpectating: false})
  return {
    meetingId: meetingId as string,
    act: () =>
      sendPublic({
        query: SET_TEAM_HEALTH_RESPONSE,
        variables: {meetingId, stageId: firstQuestionStage.id, score: 3},
        cookie: viewer.cookie
      })
  }
}

// the deadline is ahead, not behind: these tests only need the mark to be present, and a date already
// passed would let a sweep running in a parallel suite end the meeting out from under them
const startedIdleMeeting = async (scenario: Scenario) => {
  const viewer = await signUp()
  const {meetingId, act} = await scenario(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: daysAgo(70), autoEndsAt: daysFromNow(20)})
  return {viewer, meetingId, act}
}

test.each([
  ['a reflection', reflectionScenario],
  ['a vote', voteScenario],
  ['a task', taskScenario],
  ['a comment', commentScenario],
  ['an estimate', estimateScenario],
  ['a standup response', standupResponseScenario],
  ['a team health vote', teamHealthVoteScenario],
  ['a phase advance', navigateScenario],
  ['a standalone team health response', teamHealthResponseScenario],
  ['a new meeting schedule', scheduleScenario],
  ['a series schedule change', rescheduleScenario],
  ['a poker vote', pokerVoteScenario],
  ['revealing poker votes', pokerRevealScenario],
  ['revealing team health votes', teamHealthRevealScenario],
  ['a poker scope change', pokerScopeScenario],
  ['a reflection edit', reflectionEditScenario],
  ['a reflection removal', reflectionRemovalScenario],
  ['a reflection dropped on a group', reflectionDropScenario],
  ['a reflection ungrouped', reflectionUngroupScenario],
  ['a reflection group reset', reflectionGroupsResetScenario],
  ['a group rename', groupTitleScenario],
  ['a meeting rename', renameScenario],
  ['a max votes change', maxVotesScenario],
  ['a phase focus', phaseFocusScenario]
])('%s resets the clock and clears the mark', async (_label, scenario) => {
  const {meetingId, act} = await startedIdleMeeting(scenario)
  const res = await act()
  expect(res.errors).toBeUndefined()
  expect(await idleDays(meetingId)).toBe(0)
  expect(await getAutoEndsAt(meetingId)).toBeNull()
})

const reflectionDropOnNothingScenario: Scenario = async (viewer) => {
  const {meetingId, reflectionIds} = await startRetroWithReflections(viewer, 1)
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: END_DRAGGING_REFLECTION,
        variables: {reflectionId: reflectionIds[0], dropTargetType: null, dragId: 'drag'},
        cookie: viewer.cookie
      })
  }
}

test('a drag that lands on no target moves neither column', async () => {
  const {meetingId, act} = await startedIdleMeeting(reflectionDropOnNothingScenario)
  const res = await act()
  expect(res.errors).toBeUndefined()
  expect(await idleDays(meetingId)).toBe(70)
  expect(await getAutoEndsAt(meetingId)).not.toBeNull()
})

test('joining a meeting moves neither column', async () => {
  const {viewer, meetingId} = await startedIdleMeeting(standupResponseScenario)
  const teammate = await addTeammate(viewer.teamId)
  const joined = await sendPublic({
    query: JOIN_MEETING,
    variables: {meetingId},
    bearerToken: teammate.bearerToken
  })
  expect(joined.errors).toBeUndefined()
  expect(await idleDays(meetingId)).toBe(70)
  expect(await getAutoEndsAt(meetingId)).not.toBeNull()
})

test('activity on a marked meeting clears its end date entirely', async () => {
  const viewer = await signUp()
  const {meetingId, promptId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: daysAgo(89), autoEndsAt: daysFromNow(1)})
  const res = await createReflection(viewer, meetingId, promptId)
  expect(res.errors).toBeUndefined()
  expect(await getAutoEndsAt(meetingId)).toBeNull()
})

const RENAME_MEETING_PAYLOAD_CLOCK = `
  mutation RenameMeeting($meetingId: ID!, $name: String!) {
    renameMeeting(meetingId: $meetingId, name: $name) {
      meeting {
        autoEndsAt
        lastActivityAt
      }
    }
  }
`

const UPDATE_RETRO_MAX_VOTES_PAYLOAD_CLOCK = `
  mutation UpdateRetroMaxVotes($meetingId: ID!, $totalVotes: PositiveInt!, $maxVotesPerGroup: PositiveInt!) {
    updateRetroMaxVotes(
      meetingId: $meetingId
      totalVotes: $totalVotes
      maxVotesPerGroup: $maxVotesPerGroup
    ) {
      meeting {
        autoEndsAt
        lastActivityAt
      }
    }
  }
`

const SET_PHASE_FOCUS_PAYLOAD_CLOCK = `
  mutation SetPhaseFocus($meetingId: ID!, $focusedPromptId: ID) {
    setPhaseFocus(meetingId: $meetingId, focusedPromptId: $focusedPromptId) {
      meeting {
        autoEndsAt
        lastActivityAt
      }
    }
  }
`

test.each([
  [
    'a meeting rename',
    RENAME_MEETING_PAYLOAD_CLOCK,
    () => ({name: 'Sprint 42 retro'}),
    'renameMeeting'
  ],
  [
    'a max votes change',
    UPDATE_RETRO_MAX_VOTES_PAYLOAD_CLOCK,
    () => ({totalVotes: 4, maxVotesPerGroup: 2}),
    'updateRetroMaxVotes'
  ],
  [
    'a phase focus',
    SET_PHASE_FOCUS_PAYLOAD_CLOCK,
    (promptId: string) => ({focusedPromptId: promptId}),
    'setPhaseFocus'
  ]
])(
  '%s answers with the meeting already unmarked, not the mark it just cleared',
  async (_label, query, getVariables, field) => {
    const viewer = await signUp()
    const {meetingId, promptId} = await startRetro(viewer)
    await seedIdleClock(meetingId, {lastActivityAt: daysAgo(70), autoEndsAt: daysFromNow(20)})
    const res = await sendPublic({
      query,
      variables: {meetingId, ...getVariables(promptId)},
      cookie: viewer.cookie
    })
    expect(res.errors).toBeUndefined()
    const {autoEndsAt, lastActivityAt} = res.data[field].meeting
    expect(autoEndsAt).toBeNull()
    expect(Date.now() - new Date(lastActivityAt).getTime()).toBeLessThan(60_000)
  }
)

const MEETING_RESCUED = `
  subscription MeetingRescued {
    teamSubscription {
      fieldName
      StartRetrospectivePayload {
        meetingId
      }
      MeetingRescuedPayload {
        meeting {
          id
          autoEndsAt
          lastActivityAt
        }
      }
    }
  }
`

type TeamStream = Awaited<ReturnType<typeof subscribeToNotifications>>

const expectRescue = async (stream: TeamStream, meetingId: string) => {
  const rescue = await waitForSubscriptionPayload(
    stream.waitFor,
    'teamSubscription',
    'MeetingRescuedPayload'
  )
  const {lastActivityAt} = await getKysely()
    .selectFrom('NewMeeting')
    .select('lastActivityAt')
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()
  expect(rescue).toEqual({
    meeting: {id: meetingId, autoEndsAt: null, lastActivityAt: lastActivityAt.toISOString()}
  })
  expect(Date.now() - lastActivityAt.getTime()).toBeLessThan(60_000)
  const rescues = stream.messages.filter(
    ({payload}) => payload?.data?.teamSubscription?.fieldName === 'MeetingRescuedPayload'
  )
  expect(rescues).toHaveLength(1)
}

test('a teammate outside the meeting sees its deadline clear when someone adds a reflection', async () => {
  const viewer = await signUp()
  const teammate = await addTeammate(viewer.teamId)
  const stream = await subscribeToNotifications(teammate.bearerToken, MEETING_RESCUED)
  try {
    const {meetingId, promptId} = await startRetro(viewer)
    expect(
      await waitForSubscriptionPayload(
        stream.waitFor,
        'teamSubscription',
        'StartRetrospectivePayload'
      )
    ).toEqual({meetingId})
    await seedIdleClock(meetingId, {lastActivityAt: daysAgo(70), autoEndsAt: daysFromNow(20)})
    const res = await createReflection(viewer, meetingId, promptId)
    expect(res.errors).toBeUndefined()
    await expectRescue(stream, meetingId)
  } finally {
    stream.socket.close()
  }
})

test('only the marked meeting sends a rescue when both meetings get activity', async () => {
  const viewer = await signUp()
  const [unmarkedMeeting, markedMeeting] = [await startRetro(viewer), await startRetro(viewer)]
  await seedIdleClock(unmarkedMeeting.meetingId, {lastActivityAt: minutesAgo(6), autoEndsAt: null})
  await seedIdleClock(markedMeeting.meetingId, {
    lastActivityAt: daysAgo(70),
    autoEndsAt: daysFromNow(20)
  })
  const stream = await subscribeToNotifications(getSocketToken(viewer.cookie), MEETING_RESCUED)
  try {
    for (const {meetingId, promptId} of [unmarkedMeeting, markedMeeting]) {
      const res = await createReflection(viewer, meetingId, promptId)
      expect(res.errors).toBeUndefined()
    }
    await expectRescue(stream, markedMeeting.meetingId)
  } finally {
    stream.socket.close()
  }
})

test('joining a marked meeting sends no rescue', async () => {
  const {viewer, meetingId} = await startedIdleMeeting(standupResponseScenario)
  const controlMeeting = await startRetro(viewer)
  await seedIdleClock(controlMeeting.meetingId, {
    lastActivityAt: daysAgo(70),
    autoEndsAt: daysFromNow(20)
  })
  const teammate = await addTeammate(viewer.teamId)
  const stream = await subscribeToNotifications(getSocketToken(viewer.cookie), MEETING_RESCUED)
  try {
    const joinResult = await sendPublic({
      query: JOIN_MEETING,
      variables: {meetingId},
      bearerToken: teammate.bearerToken
    })
    expect(joinResult.errors).toBeUndefined()
    const {promptId, meetingId: controlId} = controlMeeting
    const reflectionResult = await createReflection(viewer, controlId, promptId)
    expect(reflectionResult.errors).toBeUndefined()
    await expectRescue(stream, controlId)
    expect(await getAutoEndsAt(meetingId)).not.toBeNull()
  } finally {
    stream.socket.close()
  }
})

test('a mutation that is refused leaves the clock alone', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: daysAgo(70), autoEndsAt: daysFromNow(20)})
  const res = await createReflection(viewer, meetingId, 'notThisMeetingsPrompt')
  expect(res.errors).toBeDefined()
  expect(await idleDays(meetingId)).toBe(70)
  expect(await getAutoEndsAt(meetingId)).not.toBeNull()
})

test('touching a meeting resets only that meeting', async () => {
  const viewer = await signUp()
  const [touchedMeeting, bystander] = [await startRetro(viewer), await startRetro(viewer)]
  const clock = {lastActivityAt: daysAgo(70), autoEndsAt: daysFromNow(20)}
  await seedIdleClock(touchedMeeting.meetingId, clock)
  await seedIdleClock(bystander.meetingId, clock)
  await touchMeetingActivity(touchedMeeting.meetingId)
  expect(await idleDays(touchedMeeting.meetingId)).toBe(0)
  expect(await idleDays(bystander.meetingId)).toBe(70)
  expect(await getAutoEndsAt(bystander.meetingId)).not.toBeNull()
})

test('touching an ended meeting changes nothing', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: daysAgo(70), autoEndsAt: daysFromNow(20)})
  await getKysely()
    .updateTable('NewMeeting')
    .set({endedAt: new Date()})
    .where('id', '=', meetingId)
    .execute()
  await touchMeetingActivity(meetingId)
  expect(await idleDays(meetingId)).toBe(70)
  expect(await getAutoEndsAt(meetingId)).not.toBeNull()
})

const touchAndWatchLoader = async (meetingId: string) => {
  const dataLoader = getNewDataLoader('touchMeetingActivityTest')
  try {
    const clearAll = jest.spyOn(dataLoader, 'clearAll')
    await touchMeetingActivityWithLoader(dataLoader, meetingId)
    return clearAll
  } finally {
    dataLoader.dispose()
  }
}

test('a touch that writes nothing leaves the cached meetings alone', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: minutesAgo(1), autoEndsAt: null})
  const clearAll = await touchAndWatchLoader(meetingId)
  expect(clearAll).not.toHaveBeenCalled()
})

test('a touch on a meeting that has ended leaves the cached meetings alone', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: daysAgo(70), autoEndsAt: daysFromNow(20)})
  await getKysely()
    .updateTable('NewMeeting')
    .set({endedAt: new Date()})
    .where('id', '=', meetingId)
    .execute()
  const clearAll = await touchAndWatchLoader(meetingId)
  expect(clearAll).not.toHaveBeenCalled()
})

test('a touch whose write fails leaves the cached meetings alone', async () => {
  const logError = jest.spyOn(Logger, 'error').mockImplementation(() => {})
  const clearAll = await touchAndWatchLoader('not\u0000a meeting id')
  expect(logError).toHaveBeenCalledTimes(1)
  expect(clearAll).not.toHaveBeenCalled()
  logError.mockRestore()
})

test('a touch that moves the clock drops the cached meetings, which now hold an old clock', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: minutesAgo(6), autoEndsAt: null})
  const clearAll = await touchAndWatchLoader(meetingId)
  expect(clearAll).toHaveBeenCalledWith('newMeetings')
})

test('a rescue drops the cached meetings, which now hold the mark', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: minutesAgo(1), autoEndsAt: daysFromNow(1)})
  const clearAll = await touchAndWatchLoader(meetingId)
  expect(clearAll).toHaveBeenCalledWith('newMeetings')
})

test('touching a meeting that does not exist resolves without error', async () => {
  await expect(touchMeetingActivity('noSuchMeeting')).resolves.toBeUndefined()
})

test('touching a meeting twice leaves it fresh and unmarked', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: daysAgo(70), autoEndsAt: daysFromNow(20)})
  await touchMeetingActivity(meetingId)
  await touchMeetingActivity(meetingId)
  expect(await idleDays(meetingId)).toBe(0)
  expect(await getAutoEndsAt(meetingId)).toBeNull()
})

test('a second touch inside the throttle window writes nothing', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: daysAgo(70), autoEndsAt: null})
  await touchMeetingActivity(meetingId)
  const rowVersionAfterFirstTouch = await getRowVersion(meetingId)
  await touchMeetingActivity(meetingId)
  expect(await getRowVersion(meetingId)).toBe(rowVersionAfterFirstTouch)
})

test('a clock last moved 4 minutes ago is left alone', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: minutesAgo(4), autoEndsAt: null})
  const rowVersionBefore = await getRowVersion(meetingId)
  await touchMeetingActivity(meetingId)
  expect(await getRowVersion(meetingId)).toBe(rowVersionBefore)
  expect(await idleSeconds(meetingId)).toBeGreaterThanOrEqual(4 * 60)
})

test('a clock last moved 6 minutes ago is refreshed', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: minutesAgo(6), autoEndsAt: null})
  const rowVersionBefore = await getRowVersion(meetingId)
  await touchMeetingActivity(meetingId)
  expect(await getRowVersion(meetingId)).not.toBe(rowVersionBefore)
  expect(await idleSeconds(meetingId)).toBeLessThan(30)
})

test('a marked meeting is rescued at once, even inside the throttle window', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: minutesAgo(1), autoEndsAt: daysFromNow(1)})
  const rowVersionBefore = await getRowVersion(meetingId)
  await touchMeetingActivity(meetingId)
  expect(await getRowVersion(meetingId)).not.toBe(rowVersionBefore)
  expect(await getAutoEndsAt(meetingId)).toBeNull()
  expect(await idleSeconds(meetingId)).toBeLessThan(30)
})

test('a mutation rescues a marked meeting whose clock moved a minute ago', async () => {
  const viewer = await signUp()
  const {meetingId, promptId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: minutesAgo(1), autoEndsAt: daysFromNow(1)})
  const res = await createReflection(viewer, meetingId, promptId)
  expect(res.errors).toBeUndefined()
  expect(await getAutoEndsAt(meetingId)).toBeNull()
})

test('a mutation inside the throttle window leaves the meeting row alone', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: minutesAgo(1), autoEndsAt: null})
  const rowVersionBefore = await getRowVersion(meetingId)
  const res = await createTask(viewer, meetingId)
  expect(res.errors).toBeUndefined()
  expect(await getRowVersion(meetingId)).toBe(rowVersionBefore)
})
