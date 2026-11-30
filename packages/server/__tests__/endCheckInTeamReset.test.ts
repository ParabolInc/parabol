import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import getKysely from '../postgres/getKysely'
import {selectTasks} from '../postgres/select'
import {sendPublic, signUp} from './common'

type Member = Awaited<ReturnType<typeof signUp>>

const paragraph = (text: string) =>
  JSON.stringify({type: 'doc', content: [{type: 'paragraph', content: [{type: 'text', text}]}]})

const START_CHECK_IN = `
  mutation StartCheckIn($teamId: ID!) {
    startCheckIn(teamId: $teamId) {
      meeting {
        id
      }
    }
  }
`

const ADD_AGENDA_ITEM = `
  mutation AddAgendaItem($newAgendaItem: CreateAgendaItemInput!) {
    addAgendaItem(newAgendaItem: $newAgendaItem) {
      agendaItem {
        id
      }
    }
  }
`

const END_CHECK_IN = `
  mutation EndCheckIn($meetingId: ID!) {
    endCheckIn(meetingId: $meetingId) {
      isKill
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

const startCheckInWithDoneTaskAndAgendaItem = async (owner: Member) => {
  const {teamId, userId, cookie} = owner
  const startCheckInResult = await sendPublic({query: START_CHECK_IN, variables: {teamId}, cookie})
  expect(startCheckInResult.errors).toBeUndefined()
  const meetingId: string = startCheckInResult.data.startCheckIn.meeting.id
  const addedAgendaItem = await sendPublic({
    query: ADD_AGENDA_ITEM,
    variables: {
      newAgendaItem: {
        content: 'Hiring plan',
        pinned: false,
        teamId,
        teamMemberId: TeamMemberId.join(teamId, userId),
        meetingId
      }
    },
    cookie
  })
  expect(addedAgendaItem.errors).toBeUndefined()
  const createdTask = await sendPublic({
    query: CREATE_TASK,
    variables: {
      newTask: {status: 'done', teamId, userId, content: paragraph('Shipped the release')}
    },
    cookie
  })
  expect(createdTask.errors).toBeUndefined()
  const taskId: string = createdTask.data.createTask.task.id
  return {meetingId, taskId}
}

const moveFacilitatorToFirstCall = async (meetingId: string) => {
  const pg = getKysely()
  const meeting = await pg
    .selectFrom('NewMeeting')
    .select('phases')
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()
  const phases = meeting.phases as {
    phaseType: string
    stages: {id: string; isComplete: boolean}[]
  }[]
  phases
    .filter(({phaseType}) => phaseType === 'checkin' || phaseType === 'updates')
    .forEach(({stages}) => {
      stages.forEach((stage) => {
        stage.isComplete = true
      })
    })
  const firstCallStage = phases.find(({phaseType}) => phaseType === 'firstcall')!.stages[0]!
  await pg
    .updateTable('NewMeeting')
    .set({phases: JSON.stringify(phases), facilitatorStageId: firstCallStage.id})
    .where('id', '=', meetingId)
    .execute()
}

const readTeamAfterEnd = async (teamId: string, taskId: string) => {
  const task = await selectTasks().where('id', '=', taskId).executeTakeFirstOrThrow()
  const agendaItems = await getKysely()
    .selectFrom('AgendaItem')
    .select('isActive')
    .where('teamId', '=', teamId)
    .execute()
  return {
    taskTags: task.tags,
    agendaItemActiveStates: agendaItems.map(({isActive}) => isActive)
  }
}

test('ending a check-in from First Call archives done tasks and clears the agenda', async () => {
  const owner = await signUp()
  const {meetingId, taskId} = await startCheckInWithDoneTaskAndAgendaItem(owner)
  await moveFacilitatorToFirstCall(meetingId)
  const endCheckInResult = await sendPublic({
    query: END_CHECK_IN,
    variables: {meetingId},
    cookie: owner.cookie
  })
  expect(endCheckInResult.errors).toBeUndefined()
  expect(endCheckInResult.data.endCheckIn.isKill).toBe(false)
  const {taskTags, agendaItemActiveStates} = await readTeamAfterEnd(owner.teamId, taskId)
  expect(taskTags).toContain('archived')
  expect(agendaItemActiveStates).toEqual([false])
}, 60000)

test('ending a check-in before Solo Updates keeps done tasks and the agenda', async () => {
  const owner = await signUp()
  const {meetingId, taskId} = await startCheckInWithDoneTaskAndAgendaItem(owner)
  const endCheckInResult = await sendPublic({
    query: END_CHECK_IN,
    variables: {meetingId},
    cookie: owner.cookie
  })
  expect(endCheckInResult.errors).toBeUndefined()
  expect(endCheckInResult.data.endCheckIn.isKill).toBe(true)
  const {taskTags, agendaItemActiveStates} = await readTeamAfterEnd(owner.teamId, taskId)
  expect(taskTags).not.toContain('archived')
  expect(agendaItemActiveStates).toEqual([true])
}, 60000)
