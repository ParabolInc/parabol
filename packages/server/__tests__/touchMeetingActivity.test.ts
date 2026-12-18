import {type RawBuilder, sql} from 'kysely'
import touchMeetingActivity from '../graphql/mutations/helpers/touchMeetingActivity'
import getKysely from '../postgres/getKysely'
import type {NewMeetingPhase} from '../postgres/types/NewMeetingPhase.d'
import getPhase from '../utils/getPhase'
import {addTeammate, sendPublic, signUp} from './common'

type Viewer = {teamId: string; userId: string; cookie: string}
type Scenario = (
  viewer: Viewer
) => Promise<{meetingId: string; act: () => Promise<{errors?: unknown}>}>

const daysAgo = (days: number) => sql<Date>`now() - ${days}::int * interval '1 day'`
const daysFromNow = (days: number) => sql<Date>`now() + ${days}::int * interval '1 day'`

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
        }
      }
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

const estimateScenario: Scenario = async (viewer) => {
  const [started, created] = await Promise.all([
    send(viewer, START_SPRINT_POKER, {teamId: viewer.teamId}),
    createTask(viewer)
  ])
  const meetingId = started.startSprintPoker.meetingId as string
  const taskId = created.data.createTask.task.id as string
  const scoped = await send(viewer, UPDATE_POKER_SCOPE, {
    meetingId,
    updates: [{service: 'PARABOL', serviceTaskId: taskId, action: 'ADD'}]
  })
  const [stage] = scoped.updatePokerScope.newStages
  return {
    meetingId,
    act: () =>
      sendPublic({
        query: SET_TASK_ESTIMATE,
        variables: {
          taskEstimate: {taskId, meetingId, dimensionName: stage.dimensionRef.name, value: '3'}
        },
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

const teamHealthVoteScenario: Scenario = async (viewer) => {
  const settings = await send(viewer, RETRO_SETTINGS, {teamId: viewer.teamId})
  await send(viewer, ENABLE_TEAM_HEALTH_SETTING, {
    settingsId: settings.viewer.team.meetingSettings.id
  })
  const {meetingId, teamHealthStageId} = await startRetro(viewer)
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

const startedIdleMeeting = async (scenario: Scenario) => {
  const viewer = await signUp()
  const {meetingId, act} = await scenario(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: daysAgo(70), autoEndsAt: daysAgo(10)})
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
  ['a phase advance', navigateScenario]
])('%s resets the clock and clears the mark', async (_label, scenario) => {
  const {meetingId, act} = await startedIdleMeeting(scenario)
  const res = await act()
  expect(res.errors).toBeUndefined()
  expect(await idleDays(meetingId)).toBe(0)
  expect(await getAutoEndsAt(meetingId)).toBeNull()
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

test('a mutation that is refused leaves the clock alone', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: daysAgo(70), autoEndsAt: daysAgo(10)})
  const res = await createReflection(viewer, meetingId, 'notThisMeetingsPrompt')
  expect(res.errors).toBeDefined()
  expect(await idleDays(meetingId)).toBe(70)
  expect(await getAutoEndsAt(meetingId)).not.toBeNull()
})

test('touching a meeting resets only that meeting', async () => {
  const viewer = await signUp()
  const [touched, bystander] = [await startRetro(viewer), await startRetro(viewer)]
  const clock = {lastActivityAt: daysAgo(70), autoEndsAt: daysAgo(10)}
  await seedIdleClock(touched.meetingId, clock)
  await seedIdleClock(bystander.meetingId, clock)
  await touchMeetingActivity(touched.meetingId)
  expect(await idleDays(touched.meetingId)).toBe(0)
  expect(await idleDays(bystander.meetingId)).toBe(70)
  expect(await getAutoEndsAt(bystander.meetingId)).not.toBeNull()
})

test('touching an ended meeting changes nothing', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: daysAgo(70), autoEndsAt: daysAgo(10)})
  await getKysely()
    .updateTable('NewMeeting')
    .set({endedAt: new Date()})
    .where('id', '=', meetingId)
    .execute()
  await touchMeetingActivity(meetingId)
  expect(await idleDays(meetingId)).toBe(70)
  expect(await getAutoEndsAt(meetingId)).not.toBeNull()
})

test('touching a meeting that does not exist resolves without error', async () => {
  await expect(touchMeetingActivity('noSuchMeeting')).resolves.toBeUndefined()
})

test('touching a meeting twice leaves it fresh and unmarked', async () => {
  const viewer = await signUp()
  const {meetingId} = await startRetro(viewer)
  await seedIdleClock(meetingId, {lastActivityAt: daysAgo(70), autoEndsAt: daysAgo(10)})
  await touchMeetingActivity(meetingId)
  await touchMeetingActivity(meetingId)
  expect(await idleDays(meetingId)).toBe(0)
  expect(await getAutoEndsAt(meetingId)).toBeNull()
})
