import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import getKysely from '../postgres/getKysely'
import {
  acceptTeamInvitation,
  addTeammate,
  persistQuery,
  signUp,
  subscribeToNotifications
} from './common'
import {
  addMentionComment,
  mentionsOf,
  paragraphWithMentions,
  removeMember,
  send,
  setUpMention,
  setUpMentionTeam,
  type TestUser,
  tokenFor,
  waitForNotificationPayload
} from './notificationFixtures'

afterAll(() => getKysely().destroy())

const NOTIFICATION_PAYLOADS = `
  subscription NotificationPayloads {
    notificationSubscription {
      fieldName
      AddedNotification { addedNotification { id type } user { id unreadNotificationCount } }
      UpdatedNotification { updatedNotification { id status } user { id unreadNotificationCount } }
      SetNotificationStatusPayload { notification { id } notifications { id } user { id unreadNotificationCount } }
    }
  }
`
const CREATE_TASK = `mutation CreateTask($newTask: CreateTaskInput!) { createTask(newTask: $newTask) { task { id } } }`
const UPDATE_TASK = `mutation UpdateTask($updatedTask: UpdateTaskInput!) { updateTask(updatedTask: $updatedTask) { task { id } } }`
const ADD_TEAM = `mutation AddTeam($newTeam: NewTeamInput!, $invitees: [Email!]) { addTeam(newTeam: $newTeam, invitees: $invitees) { team { id } } }`
const ARCHIVE_TEAM = `mutation ArchiveTeam($teamId: ID!) { archiveTeam(teamId: $teamId) { __typename } }`
const SET_ORG_USER_ROLE = `mutation SetOrgUserRole($orgId: ID!, $userId: ID!, $role: OrgUserRole) { setOrgUserRole(orgId: $orgId, userId: $userId, role: $role) { __typename } }`
const DELETE_TASK = `mutation DeleteTask($taskId: ID!) { deleteTask(taskId: $taskId) { __typename } }`
const INVITE_TO_TEAM = `mutation InviteToTeam($teamId: ID!, $invitees: [Email!]!) { inviteToTeam(teamId: $teamId, invitees: $invitees) { __typename } }`
const UNREAD_COUNT = `query UnreadCount { viewer { unreadNotificationCount } }`
const TEAM_CHANGE_PAYLOADS = `
  subscription TeamChangePayloads {
    notificationSubscription {
      fieldName
      AuthTokenPayload { id }
      AddedNotification { user { id unreadNotificationCount } }
      UpdatedNotification { user { id unreadNotificationCount } }
      SetNotificationStatusPayload { user { id unreadNotificationCount } }
    }
  }
`

const lastUnreadCountHeard = (
  messages: Awaited<ReturnType<typeof subscribeToNotifications>>['messages']
) =>
  messages
    .filter(({type}) => type === 'next')
    .map(({payload}) => {
      const subscriptionPayload = payload?.data?.notificationSubscription
      return subscriptionPayload?.[subscriptionPayload.fieldName]?.user?.unreadNotificationCount
    })
    .filter((unreadCount): unreadCount is number => typeof unreadCount === 'number')
    .at(-1)

const freshUnreadCount = async (userId: string) => {
  const unreadCountResult = await send(UNREAD_COUNT, {}, {bearerToken: await tokenFor(userId)})
  return unreadCountResult.viewer.unreadNotificationCount as number
}

const joinNewTeam = async (owner: TestUser, invitee: TestUser) => {
  const addTeamResult = await send(
    ADD_TEAM,
    {newTeam: {name: 'N4 team', orgId: owner.orgId, isPublic: false}, invitees: [invitee.email]},
    {cookie: owner.cookie}
  )
  const teamId = addTeamResult.addTeam.team.id as string
  const teammate = await acceptTeamInvitation(teamId, invitee)
  return {teamId, teammate}
}

test('an invitation reaches the person live with their new unread count', async () => {
  const owner = await signUp()
  const teammate = await signUp()
  const {socket, waitFor} = await subscribeToNotifications(
    await tokenFor(teammate.userId),
    NOTIFICATION_PAYLOADS
  )

  await send(
    ADD_TEAM,
    {
      newTeam: {name: 'N4 invite', orgId: owner.orgId, isPublic: false},
      invitees: [teammate.email]
    },
    {cookie: owner.cookie}
  )

  const heardPayload = await waitForNotificationPayload(waitFor, 'AddedNotification')
  expect(heardPayload).toEqual({
    addedNotification: {id: expect.any(String), type: 'TEAM_INVITATION'},
    user: {id: teammate.userId, unreadNotificationCount: 1}
  })
  socket.close()
})

const rowsFor = (userId: string) =>
  getKysely().selectFrom('Notification').select('type').where('userId', '=', userId).execute()

const taskInvolvesUserIds = async (teamId: string) =>
  (
    await getKysely()
      .selectFrom('Notification')
      .select('userId')
      .where('type', '=', 'TASK_INVOLVES')
      .where('teamId', '=', teamId)
      .execute()
  ).map(({userId}) => userId)

test('a mention reaches a teammate live and someone outside the team gets nothing', async () => {
  const {owner, member, outsider, discussionId} = await setUpMentionTeam()
  const memberSocket = await subscribeToNotifications(
    await tokenFor(member.userId),
    NOTIFICATION_PAYLOADS
  )
  const outsiderSocket = await subscribeToNotifications(
    await tokenFor(outsider.userId),
    NOTIFICATION_PAYLOADS
  )

  await addMentionComment(owner, discussionId, [member, outsider])

  const memberPayload = await waitForNotificationPayload(memberSocket.waitFor, 'AddedNotification')
  expect(memberPayload).toEqual({
    addedNotification: {id: expect.any(String), type: 'DISCUSSION_MENTIONED'},
    user: {id: member.userId, unreadNotificationCount: 1}
  })
  expect(
    await waitForNotificationPayload(outsiderSocket.waitFor, 'AddedNotification', () => true, 1000)
  ).toBeNull()
  expect(await rowsFor(outsider.userId)).toEqual([])
  memberSocket.socket.close()
  outsiderSocket.socket.close()
})

test('mentioning a teammate twice in one comment notifies them once', async () => {
  const {owner, member, discussionId} = await setUpMentionTeam()

  await addMentionComment(owner, discussionId, [member, member])

  expect(await rowsFor(member.userId)).toEqual([{type: 'DISCUSSION_MENTIONED'}])
})

test('a reply to the answer of someone who left the team notifies nobody', async () => {
  const {owner, member, meetingId} = await setUpMentionTeam()
  const {id: memberDiscussionId} = await getKysely()
    .selectFrom('Discussion')
    .select('id')
    .where('meetingId', '=', meetingId)
    .where('discussionTopicId', '=', TeamMemberId.join(owner.teamId, member.userId))
    .executeTakeFirstOrThrow()
  const repliedRowsFor = async (userId: string) =>
    (await rowsFor(userId)).filter(({type}) => type === 'RESPONSE_REPLIED')
  await addMentionComment(owner, memberDiscussionId, [])
  expect(await repliedRowsFor(member.userId)).toEqual([{type: 'RESPONSE_REPLIED'}])

  await removeMember(owner, member)
  await addMentionComment(owner, memberDiscussionId, [])

  expect(await repliedRowsFor(member.userId)).toEqual([{type: 'RESPONSE_REPLIED'}])
})

test('a task that mentions someone outside the team notifies only the teammate', async () => {
  const {owner, member, outsider} = await setUpMentionTeam()

  await send(
    CREATE_TASK,
    {
      newTask: {
        teamId: owner.teamId,
        status: 'active',
        content: paragraphWithMentions('Ship it ', mentionsOf([member, member, outsider]))
      }
    },
    {cookie: owner.cookie}
  )

  expect(await taskInvolvesUserIds(owner.teamId)).toEqual([member.userId])
})

test('editing a task to mention someone outside the team notifies only the teammate', async () => {
  const {owner, member, outsider} = await setUpMentionTeam()
  const createTaskResult = await send(
    CREATE_TASK,
    {newTask: {teamId: owner.teamId, status: 'active'}},
    {cookie: owner.cookie}
  )

  await send(
    UPDATE_TASK,
    {
      updatedTask: {
        id: createTaskResult.createTask.task.id,
        content: paragraphWithMentions('Ship it ', mentionsOf([member, member, outsider]))
      }
    },
    {cookie: owner.cookie}
  )

  expect(await taskInvolvesUserIds(owner.teamId)).toEqual([member.userId])
})

test('a task assigned to a teammate reaches them live with their unread count', async () => {
  const {owner, member} = await setUpMentionTeam()
  const {socket, waitFor} = await subscribeToNotifications(
    await tokenFor(member.userId),
    NOTIFICATION_PAYLOADS
  )

  await send(
    CREATE_TASK,
    {newTask: {teamId: owner.teamId, status: 'active', userId: member.userId}},
    {cookie: owner.cookie}
  )

  const heardPayload = await waitForNotificationPayload(waitFor, 'AddedNotification')
  expect(heardPayload).toEqual({
    addedNotification: {id: expect.any(String), type: 'TASK_INVOLVES'},
    user: {id: member.userId, unreadNotificationCount: 1}
  })
  socket.close()
})

test('a removal notice reaches the removed person live with their unread count', async () => {
  const owner = await signUp()
  const teammate = await addTeammate(owner.teamId)
  const {socket, waitFor} = await subscribeToNotifications(
    await tokenFor(teammate.userId),
    NOTIFICATION_PAYLOADS
  )

  await removeMember(owner, teammate)

  const heardPayload = await waitForNotificationPayload(waitFor, 'AddedNotification')
  expect(heardPayload).toEqual({
    addedNotification: {id: expect.any(String), type: 'KICKED_OUT'},
    user: {id: teammate.userId, unreadNotificationCount: 1}
  })
  socket.close()
})

type AddedNotificationPayload = {
  addedNotification: {id: string; type: string}
  user: {id: string; unreadNotificationCount: number}
}

test('members of an archived team hear it live', async () => {
  const owner = await signUp()
  const {teamId, teammate} = await joinNewTeam(owner, await signUp())
  const {socket, waitFor} = await subscribeToNotifications(
    await tokenFor(teammate.userId),
    NOTIFICATION_PAYLOADS
  )

  await send(ARCHIVE_TEAM, {teamId}, {cookie: owner.cookie})

  const heardPayload = await waitForNotificationPayload<AddedNotificationPayload>(
    waitFor,
    'AddedNotification',
    ({addedNotification}) => addedNotification.type === 'TEAM_ARCHIVED'
  )
  expect(heardPayload?.user.unreadNotificationCount).toBe(1)
  socket.close()
})

test('a new billing leader hears it live', async () => {
  const owner = await signUp()
  const {teammate} = await joinNewTeam(owner, await signUp())
  const {socket, waitFor} = await subscribeToNotifications(
    await tokenFor(teammate.userId),
    NOTIFICATION_PAYLOADS
  )

  await send(
    SET_ORG_USER_ROLE,
    {orgId: owner.orgId, userId: teammate.userId, role: 'BILLING_LEADER'},
    {cookie: owner.cookie}
  )

  const heardPayload = await waitForNotificationPayload<AddedNotificationPayload>(
    waitFor,
    'AddedNotification',
    ({addedNotification}) => addedNotification.type === 'PROMOTE_TO_BILLING_LEADER'
  )
  expect(heardPayload?.user.unreadNotificationCount).toBe(1)
  socket.close()
})

test('accepting an invitation lowers the count in every tab', async () => {
  const owner = await signUp()
  const teammate = await signUp()
  const {socket, waitFor} = await subscribeToNotifications(
    await tokenFor(teammate.userId),
    NOTIFICATION_PAYLOADS
  )
  const addTeamResult = await send(
    ADD_TEAM,
    {newTeam: {name: 'N4 accept', orgId: owner.orgId, isPublic: false}, invitees: [teammate.email]},
    {cookie: owner.cookie}
  )
  const invitationPayload = await waitForNotificationPayload<AddedNotificationPayload>(
    waitFor,
    'AddedNotification'
  )
  expect(invitationPayload).toEqual({
    addedNotification: {id: expect.any(String), type: 'TEAM_INVITATION'},
    user: {id: teammate.userId, unreadNotificationCount: 1}
  })
  const invitationNotificationId = invitationPayload!.addedNotification.id

  await acceptTeamInvitation(addTeamResult.addTeam.team.id, teammate)

  const updatedPayload = await waitForNotificationPayload(waitFor, 'UpdatedNotification')
  expect(updatedPayload).toEqual({
    updatedNotification: {id: invitationNotificationId, status: 'CLICKED'},
    user: {id: teammate.userId, unreadNotificationCount: 0}
  })
  socket.close()
})

test('deleting a task sends the new count to the people it named, and nobody else', async () => {
  const {owner, member} = await setUpMentionTeam()
  const createTaskResult = await send(
    CREATE_TASK,
    {
      newTask: {
        teamId: owner.teamId,
        status: 'active',
        content: paragraphWithMentions('Ship it ', mentionsOf([member]))
      }
    },
    {cookie: owner.cookie}
  )
  expect(await rowsFor(member.userId)).toEqual([{type: 'TASK_INVOLVES'}])
  const bystander = await addTeammate(owner.teamId)
  const memberSocket = await subscribeToNotifications(
    await tokenFor(member.userId),
    NOTIFICATION_PAYLOADS
  )
  const bystanderSocket = await subscribeToNotifications(
    await tokenFor(bystander.userId),
    NOTIFICATION_PAYLOADS
  )

  await send(DELETE_TASK, {taskId: createTaskResult.createTask.task.id}, {cookie: owner.cookie})

  const memberCountPayload = await waitForNotificationPayload(
    memberSocket.waitFor,
    'SetNotificationStatusPayload'
  )
  expect(memberCountPayload).toEqual({
    notification: null,
    notifications: [],
    user: {id: member.userId, unreadNotificationCount: 0}
  })
  expect(
    await waitForNotificationPayload(
      bystanderSocket.waitFor,
      'SetNotificationStatusPayload',
      () => true,
      1000
    )
  ).toBeNull()
  expect(await rowsFor(member.userId)).toEqual([])
  memberSocket.socket.close()
  bystanderSocket.socket.close()
})

test('the person a task was assigned to deletes it and the tab they deleted from hears the count drop', async () => {
  const {owner, member} = await setUpMentionTeam()
  const createTaskResult = await send(
    CREATE_TASK,
    {newTask: {teamId: owner.teamId, status: 'active', userId: member.userId}},
    {cookie: owner.cookie}
  )
  expect(await rowsFor(member.userId)).toEqual([{type: 'TASK_INVOLVES'}])
  const {socket, waitFor} = await subscribeToNotifications(
    await tokenFor(member.userId),
    NOTIFICATION_PAYLOADS
  )
  const deleteOperationId = 'delete-task'

  socket.send(
    JSON.stringify({
      id: deleteOperationId,
      type: 'subscribe',
      payload: {
        query: '',
        docId: await persistQuery(DELETE_TASK),
        variables: {taskId: createTaskResult.createTask.task.id}
      }
    })
  )

  const deleteTaskMessage = await waitFor(
    (message) =>
      ['next', 'error'].includes(message.type) &&
      'id' in message &&
      message.id === deleteOperationId
  )
  expect(deleteTaskMessage.type).toBe('next')
  expect(deleteTaskMessage.payload.errors).toBeUndefined()
  const memberCountPayload = await waitForNotificationPayload(
    waitFor,
    'SetNotificationStatusPayload'
  )
  expect(memberCountPayload).toEqual({
    notification: null,
    notifications: [],
    user: {id: member.userId, unreadNotificationCount: 0}
  })
  socket.close()
})

test('a removed person last hears the unread count of the teams they are still on', async () => {
  const {owner, member} = await setUpMention()
  const {socket, waitFor, messages} = await subscribeToNotifications(
    await tokenFor(member.userId),
    TEAM_CHANGE_PAYLOADS
  )

  await removeMember(owner, member)

  await waitForNotificationPayload(waitFor, 'SetNotificationStatusPayload')
  socket.close()
  const unreadCountAfterRemoval = await freshUnreadCount(member.userId)
  expect(unreadCountAfterRemoval).toBe(1)
  expect(lastUnreadCountHeard(messages)).toBe(unreadCountAfterRemoval)
})

test('someone who rejoins a team last hears the unread count that includes its old mentions', async () => {
  const {owner, member} = await setUpMention()
  await removeMember(owner, member)
  await send(
    INVITE_TO_TEAM,
    {teamId: owner.teamId, invitees: [member.email]},
    {cookie: owner.cookie}
  )
  const {socket, waitFor, messages} = await subscribeToNotifications(
    await tokenFor(member.userId),
    TEAM_CHANGE_PAYLOADS
  )

  await acceptTeamInvitation(owner.teamId, member)

  await waitForNotificationPayload(waitFor, 'SetNotificationStatusPayload')
  socket.close()
  const unreadCountAfterRejoining = await freshUnreadCount(member.userId)
  expect(unreadCountAfterRejoining).toBe(2)
  expect(lastUnreadCountHeard(messages)).toBe(unreadCountAfterRejoining)
})
