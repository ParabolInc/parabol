import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import getKysely from '../postgres/getKysely'
import {signUp, subscribeToNotifications} from './common'
import {
  addMentionComment,
  mentionsOf,
  paragraphWithMentions,
  removeMember,
  send,
  setUpMentionTeam,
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
    }
  }
`
const CREATE_TASK = `mutation CreateTask($newTask: CreateTaskInput!) { createTask(newTask: $newTask) { task { id } } }`
const UPDATE_TASK = `mutation UpdateTask($updatedTask: UpdateTaskInput!) { updateTask(updatedTask: $updatedTask) { task { id } } }`
const ADD_TEAM = `mutation AddTeam($newTeam: NewTeamInput!, $invitees: [Email!]) { addTeam(newTeam: $newTeam, invitees: $invitees) { team { id } } }`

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
  const created = await send(
    CREATE_TASK,
    {newTask: {teamId: owner.teamId, status: 'active'}},
    {cookie: owner.cookie}
  )

  await send(
    UPDATE_TASK,
    {
      updatedTask: {
        id: created.createTask.task.id,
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
