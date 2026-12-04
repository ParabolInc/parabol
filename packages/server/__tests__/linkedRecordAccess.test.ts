import {readFileSync} from 'node:fs'
import path from 'node:path'
import {randomUUIDv7} from 'crypto'
import ActivityDetailsQuery from 'parabol-client/__generated__/ActivityDetailsQuery.graphql'
import MeetingMemberId from 'parabol-client/shared/gqlIds/MeetingMemberId'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import AuthToken from '../database/types/AuthToken'
import getKysely from '../postgres/getKysely'
import encodeAuthToken from '../utils/encodeAuthToken'
import {addTeammate, createPatBearerToken, sendPublic, signUp} from './common'
import {
  type Auth,
  removeMember,
  send,
  startTeamPrompt,
  type TestUser,
  tokenFor
} from './notificationFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

const JOIN_MEETING = `
  mutation JoinMeeting($meetingId: ID!) {
    joinMeeting(meetingId: $meetingId) {
      meetingId
    }
  }
`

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

const CREATE_TASK = `
  mutation CreateTask($newTask: CreateTaskInput!) {
    createTask(newTask: $newTask) {
      task {
        id
      }
    }
  }
`

const CHANGE_TASK_TEAM = `
  mutation ChangeTaskTeam($taskId: ID!, $teamId: ID!) {
    changeTaskTeam(taskId: $taskId, teamId: $teamId) {
      task {
        id
      }
    }
  }
`

const TEAM_NOTIFICATIONS = `
  query TeamNotifications($meetingId: ID!) {
    viewer {
      notifications(first: 10, types: [TASK_INVOLVES, KICKED_OUT]) {
        edges {
          node {
            ... on NotifyTaskInvolves {
              changeAuthor {
                userId
                tasks {
                  edges {
                    node {
                      id
                    }
                  }
                }
                meetingMember(meetingId: $meetingId) {
                  id
                }
              }
            }
            ... on NotifyKickedOut {
              team {
                id
                viewerTeamMember {
                  id
                }
              }
            }
          }
        }
      }
    }
  }
`

const TEAM_MEETING_MEMBERS = `
  query TeamMeetingMembers($teamId: ID!, $meetingId: ID!) {
    viewer {
      team(teamId: $teamId) {
        teamMembers {
          userId
          meetingMember(meetingId: $meetingId) {
            id
          }
        }
      }
    }
  }
`

const TEAM_TASK_LINKS = `
  query TeamTaskLinks($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        tasks {
          edges {
            node {
              id
              meeting {
                id
              }
              discussion {
                id
              }
              agendaItem {
                id
              }
            }
          }
        }
      }
    }
  }
`

// the client sends the ActivityDetailsQuery it persisted at build time
const getPersistedActivityDetailsQuery = () => {
  const queryMap = JSON.parse(
    readFileSync(path.join(__dirname, '../../../queryMap.json'), 'utf8')
  ) as Record<string, string>
  return queryMap[ActivityDetailsQuery.params.id!]!
}

type NewTask = {teamId: string; userId?: string; meetingId?: string; discussionId?: string}

const createTask = async (newTask: NewTask, auth: Auth) => {
  const created = await send(CREATE_TASK, {newTask: {status: 'active', ...newTask}}, auth)
  return created.createTask.task.id as string
}

const startCheckInWithAgendaItem = async ({teamId, userId, cookie}: TestUser) => {
  const started = await send(START_CHECK_IN, {teamId}, {cookie})
  const meetingId = started.startCheckIn.meeting.id as string
  const teamMemberId = TeamMemberId.join(teamId, userId)
  const added = await send(
    ADD_AGENDA_ITEM,
    {newAgendaItem: {content: 'Hiring plan', pinned: false, teamId, teamMemberId, meetingId}},
    {cookie}
  )
  const {id: discussionId} = await getKysely()
    .selectFrom('Discussion')
    .select('id')
    .where('meetingId', '=', meetingId)
    .executeTakeFirstOrThrow()
  return {meetingId, discussionId, agendaItemId: added.addAgendaItem.agendaItem.id as string}
}

test('someone removed from a team gets none of its tasks or meeting members from their old notifications', async () => {
  const owner = await signUp()
  const member = await addTeammate(owner.teamId)
  const meetingId = await startTeamPrompt(owner)
  const ownerAuth = {cookie: owner.cookie}
  const ownerTaskId = await createTask({teamId: owner.teamId, userId: owner.userId}, ownerAuth)
  await createTask({teamId: owner.teamId, userId: member.userId}, ownerAuth)

  const beforeRemoval = await send(
    TEAM_NOTIFICATIONS,
    {meetingId},
    {bearerToken: member.bearerToken}
  )
  expect(beforeRemoval.viewer.notifications.edges).toEqual([
    {
      node: {
        changeAuthor: {
          userId: owner.userId,
          tasks: {edges: expect.arrayContaining([{node: {id: ownerTaskId}}])},
          meetingMember: {id: MeetingMemberId.join(meetingId, owner.userId)}
        }
      }
    }
  ])

  await removeMember(owner, member)

  const afterRemoval = await send(
    TEAM_NOTIFICATIONS,
    {meetingId},
    {bearerToken: await tokenFor(member.userId)}
  )
  expect(afterRemoval.viewer.notifications.edges).toIncludeSameMembers([
    {node: {changeAuthor: {userId: owner.userId, tasks: null, meetingMember: null}}},
    {node: {team: {id: owner.teamId, viewerTeamMember: null}}}
  ])
})

test('a teammate does not lead to their meeting member on a team the viewer is not on', async () => {
  const owner = await signUp()
  const teammate = await addTeammate(owner.teamId)
  const meetingId = await startTeamPrompt(teammate)

  const sharedTeam = await send(
    TEAM_MEETING_MEMBERS,
    {teamId: owner.teamId, meetingId},
    {cookie: owner.cookie}
  )
  expect(sharedTeam.viewer.team.teamMembers).toIncludeSameMembers([
    {userId: owner.userId, meetingMember: null},
    {userId: teammate.userId, meetingMember: null}
  ])

  const meetingTeam = await send(
    TEAM_MEETING_MEMBERS,
    {teamId: teammate.teamId, meetingId},
    {cookie: teammate.cookie}
  )
  expect(meetingTeam.viewer.team.teamMembers).toEqual([
    {
      userId: teammate.userId,
      meetingMember: {id: MeetingMemberId.join(meetingId, teammate.userId)}
    }
  ])
})

test('a task moved to another team shows its meeting, discussion and agenda item only to viewers on the team they belong to', async () => {
  const owner = await signUp()
  const mover = await addTeammate(owner.teamId)
  const newTeammate = await addTeammate(mover.teamId)
  const {meetingId, discussionId, agendaItemId} = await startCheckInWithAgendaItem(owner)
  const taskId = await createTask(
    {teamId: owner.teamId, userId: mover.userId, meetingId, discussionId},
    {cookie: owner.cookie}
  )
  await send(CHANGE_TASK_TEAM, {taskId, teamId: mover.teamId}, {bearerToken: mover.bearerToken})

  const readTaskLinks = async (bearerToken: string) => {
    const {viewer} = await send(TEAM_TASK_LINKS, {teamId: mover.teamId}, {bearerToken})
    const edges = viewer.team.tasks.edges as {node: {id: string}}[]
    return edges.find(({node}) => node.id === taskId)?.node
  }
  const scopes = ['USERS_READ', 'TEAMS_READ', 'TASKS_READ', 'MEETINGS_READ']
  const createLimitedToken = (grantedTeamIds: string[]) =>
    createPatBearerToken(mover.cookie, scopes, {
      grantedOrgIds: [],
      grantedTeamIds,
      grantedPageIds: []
    })
  const hiddenLinks = {id: taskId, meeting: null, discussion: null, agendaItem: null}
  const shownLinks = {
    id: taskId,
    meeting: {id: meetingId},
    discussion: {id: discussionId},
    agendaItem: {id: agendaItemId}
  }

  expect(await readTaskLinks(newTeammate.bearerToken)).toEqual(hiddenLinks)
  expect(await readTaskLinks(await createLimitedToken([mover.teamId]))).toEqual(hiddenLinks)

  expect(await readTaskLinks(mover.bearerToken)).toEqual(shownLinks)
  expect(await readTaskLinks(await createLimitedToken([owner.teamId, mover.teamId]))).toEqual(
    shownLinks
  )
  const superUserToken = encodeAuthToken(
    new AuthToken({sub: newTeammate.userId, tms: [mover.teamId], rol: 'su'})
  )
  expect(await readTaskLinks(superUserToken)).toEqual(shownLinks)
})

test('createTask refuses a meeting on another team and accepts one on the same team', async () => {
  const owner = await signUp()
  const member = await addTeammate(owner.teamId)
  const memberAuth = {bearerToken: member.bearerToken}
  const meetingId = await startTeamPrompt(owner)
  await send(JOIN_MEETING, {meetingId}, memberAuth)

  const refused = await sendPublic({
    query: CREATE_TASK,
    variables: {newTask: {status: 'active', teamId: member.teamId, meetingId}},
    ...memberAuth
  })
  expect(refused.errors).toEqual([
    expect.objectContaining({
      message: 'Meeting teamId does not match task teamId',
      extensions: expect.objectContaining({code: 'BAD_USER_INPUT'})
    })
  ])

  const taskId = await createTask({teamId: owner.teamId, meetingId}, memberAuth)
  const meetingTasks = await getKysely()
    .selectFrom('Task')
    .select(['id', 'teamId'])
    .where('meetingId', '=', meetingId)
    .execute()
  expect(meetingTasks).toEqual([{id: taskId, teamId: owner.teamId}])
})

test.each([
  ['someone', null],
  ['a superuser', 'su' as const]
])(
  '%s who left a public team still loads ActivityDetailsQuery without errors',
  async (_viewer, rol) => {
    const owner = await signUp()
    const viewer = await addTeammate(owner.teamId)
    await getKysely()
      .insertInto('OrganizationUser')
      .values({id: randomUUIDv7(), orgId: owner.orgId, userId: viewer.userId})
      .execute()
    await getKysely()
      .updateTable('Team')
      .set({isPublic: true})
      .where('id', '=', owner.teamId)
      .execute()
    await removeMember(owner, viewer)

    const activityDetails = await send(
      getPersistedActivityDetailsQuery(),
      {activityId: 'workingStuckTemplate'},
      {bearerToken: encodeAuthToken(new AuthToken({sub: viewer.userId, tms: [viewer.teamId], rol}))}
    )

    const organizations = activityDetails.viewer.organizations as {
      teams: {id: string; viewerTeamMember: {id: string} | null}[]
    }[]
    const orgTeams = organizations.flatMap(({teams}) => teams)
    expect(orgTeams.find(({id}) => id === owner.teamId)?.viewerTeamMember).toBeNull()
    expect(orgTeams.find(({id}) => id === viewer.teamId)?.viewerTeamMember?.id).toBe(
      TeamMemberId.join(viewer.teamId, viewer.userId)
    )
  }
)
