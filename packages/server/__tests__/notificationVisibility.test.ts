import ms from 'ms'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {sendIntranet, signUp} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {
  insertMentionCopy,
  insertNotifications,
  type NotificationFixtureRow,
  removeMember,
  SECRET_TEXT,
  send,
  setUpInterleavedHiddenRows,
  setUpMention,
  startTeamPrompt,
  tokenFor
} from './notificationFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

const MENTION_NOTIFICATIONS = `
  query MentionNotifications {
    viewer {
      notifications(first: 20) {
        edges {
          node {
            __typename
            id
            type
            ... on NotifyDiscussionMentioned {
              comment {
                plaintextContent
              }
              discussion {
                thread(first: 10) {
                  edges {
                    node {
                      ... on Comment {
                        plaintextContent
                      }
                    }
                  }
                }
              }
            }
            ... on NotifyKickedOut {
              team {
                id
              }
            }
            ... on NotifyTeamArchived {
              team {
                id
              }
            }
          }
        }
      }
    }
  }
`

const SET_NOTIFICATION_STATUS = `
  mutation SetNotificationStatus($notificationId: ID!, $status: NotificationStatusEnum!) {
    setNotificationStatus(notificationId: $notificationId, status: $status) {
      notification {
        id
        status
        ... on NotifyDiscussionMentioned {
          comment {
            plaintextContent
          }
          discussion {
            thread(first: 10) {
              edges {
                node {
                  ... on Comment {
                    plaintextContent
                  }
                }
              }
            }
          }
        }
      }
    }
  }
`

const SEND_BATCH_NOTIFICATION_EMAILS = `
  mutation SendBatchNotificationEmails {
    sendBatchNotificationEmails
  }
`

const PAGED_NOTIFICATIONS = `
  query PagedNotifications($after: DateTime) {
    viewer {
      notifications(
        first: 2
        after: $after
        types: [MEETING_STAGE_TIME_LIMIT_END, KICKED_OUT, TEAM_ARCHIVED]
      ) {
        edges {
          node {
            id
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  }
`

const RETIRED_TYPES_PROBE = `
  query RetiredTypesProbe($retiredId: ID!) {
    viewer {
      notifications(first: 20) { edges { node { id } } }
      notificationList(first: 20) { edges { node { id } } }
      firstTwo: notificationList(first: 2) { edges { node { id } } pageInfo { hasNextPage } }
      unreadNotificationCount
      notification(id: $retiredId) { id }
      pinnedNotifications: notifications(first: 10, types: [TEAMS_LIMIT_REMINDER, PROMPT_TO_JOIN_ORG, REQUEST_TO_JOIN_ORG]) {
        edges { node { id } }
      }
    }
  }
`

type NotificationNode = {id: string; type: string; team?: {id: string}}
type NotificationsData = {viewer: {notifications: {edges: {node: NotificationNode}[]}}}

const nodesOf = (data: NotificationsData) => data.viewer.notifications.edges.map(({node}) => node)

test('a member removed from a team no longer reads its thread through an old mention', async () => {
  const {owner, member} = await setUpMention()
  const notificationsBeforeRemoval = await send(
    MENTION_NOTIFICATIONS,
    {},
    {bearerToken: await tokenFor(member.userId)}
  )
  expect(JSON.stringify(notificationsBeforeRemoval)).toContain(SECRET_TEXT)

  await removeMember(owner, member)

  const notificationsAfterRemoval = await send(
    MENTION_NOTIFICATIONS,
    {},
    {bearerToken: await tokenFor(member.userId)}
  )
  expect(nodesOf(notificationsAfterRemoval).map(({type}) => type)).not.toContain(
    'DISCUSSION_MENTIONED'
  )
  expect(nodesOf(notificationsAfterRemoval)).toContainEqual(
    expect.objectContaining({type: 'KICKED_OUT', team: {id: owner.teamId}})
  )
  expect(JSON.stringify(notificationsAfterRemoval)).not.toContain(SECRET_TEXT)
})

test('an access token held by the removed member hides the thread too', async () => {
  const {owner, member} = await setUpMention()
  const bearerToken = await createPersonalAccessToken(
    ['USERS_READ', 'MEETINGS_READ', 'COMMENTS_READ'],
    {
      cookie: member.cookie
    }
  )
  const notificationsBeforeRemoval = await send(MENTION_NOTIFICATIONS, {}, {bearerToken})
  expect(JSON.stringify(notificationsBeforeRemoval)).toContain(SECRET_TEXT)

  await removeMember(owner, member)

  const notificationsAfterRemoval = await send(MENTION_NOTIFICATIONS, {}, {bearerToken})
  const typesAfterRemoval = nodesOf(notificationsAfterRemoval).map(({type}) => type)
  expect(typesAfterRemoval).not.toContain('DISCUSSION_MENTIONED')
  expect(typesAfterRemoval).toContain('KICKED_OUT')
  expect(JSON.stringify(notificationsAfterRemoval)).not.toContain(SECRET_TEXT)
})

test('someone mentioned from outside the team never sees the thread', async () => {
  const {member, outsider, meetingId} = await setUpMention()
  await insertMentionCopy(meetingId, member.userId, outsider.userId)

  const outsiderNotifications = await send(MENTION_NOTIFICATIONS, {}, {cookie: outsider.cookie})

  expect(nodesOf(outsiderNotifications).map(({type}) => type)).not.toContain('DISCUSSION_MENTIONED')
  expect(JSON.stringify(outsiderNotifications)).not.toContain(SECRET_TEXT)
})

test('a viewer on no team still gets KICKED_OUT and TEAM_ARCHIVED rows about the team', async () => {
  const {owner, member} = await setUpMention()
  await removeMember(owner, member)
  await getKysely()
    .insertInto('Notification')
    .values({
      id: generateUID(),
      type: 'TEAM_ARCHIVED',
      userId: member.userId,
      teamId: owner.teamId,
      archivorUserId: owner.userId
    })
    .execute()

  const notificationsOnNoTeam = await send(
    MENTION_NOTIFICATIONS,
    {},
    {bearerToken: await tokenFor(member.userId, [])}
  )

  const notificationTypesOnNoTeam = nodesOf(notificationsOnNoTeam).map(({type}) => type)
  expect(notificationTypesOnNoTeam).toContain('KICKED_OUT')
  expect(notificationTypesOnNoTeam).toContain('TEAM_ARCHIVED')
  expect(notificationTypesOnNoTeam).not.toContain('DISCUSSION_MENTIONED')
})

test('rejoining the team shows the mention again', async () => {
  const {owner, member} = await setUpMention()
  await removeMember(owner, member)
  await getKysely()
    .updateTable('TeamMember')
    .set({isNotRemoved: true})
    .where('id', '=', TeamMemberId.join(owner.teamId, member.userId))
    .execute()

  const notificationsAfterRejoin = await send(
    MENTION_NOTIFICATIONS,
    {},
    {bearerToken: await tokenFor(member.userId)}
  )

  expect(JSON.stringify(notificationsAfterRejoin)).toContain(SECRET_TEXT)
})

test('hidden rows do not skew pagination', async () => {
  const {viewer, rowIds} = await setUpInterleavedHiddenRows()

  const firstPage = await send(PAGED_NOTIFICATIONS, {}, {cookie: viewer.cookie})
  expect(nodesOf(firstPage).map(({id}) => id)).toEqual([rowIds[0], rowIds[2]])
  expect(firstPage.viewer.notifications.pageInfo.hasNextPage).toBe(true)

  const secondPage = await send(
    PAGED_NOTIFICATIONS,
    {after: firstPage.viewer.notifications.pageInfo.endCursor},
    {cookie: viewer.cookie}
  )
  expect(nodesOf(secondPage).map(({id}) => id)).toEqual([rowIds[4]])
  expect(secondPage.viewer.notifications.pageInfo.hasNextPage).toBe(false)
})

test('marking an old mention read after leaving does not return its thread', async () => {
  const {owner, member} = await setUpMention()
  const memberAuth = {bearerToken: await tokenFor(member.userId)}
  const mentionId = nodesOf(await send(MENTION_NOTIFICATIONS, {}, memberAuth)).find(
    ({type}) => type === 'DISCUSSION_MENTIONED'
  )!.id

  const markReadWhileMember = await send(
    SET_NOTIFICATION_STATUS,
    {notificationId: mentionId, status: 'READ'},
    memberAuth
  )
  expect(markReadWhileMember.setNotificationStatus.notification).toMatchObject({
    id: mentionId,
    status: 'READ'
  })
  expect(JSON.stringify(markReadWhileMember)).toContain(SECRET_TEXT)

  await removeMember(owner, member)
  const formerMemberAuth = {bearerToken: await tokenFor(member.userId)}
  const kickedOutId = nodesOf(await send(MENTION_NOTIFICATIONS, {}, formerMemberAuth)).find(
    ({type}) => type === 'KICKED_OUT'
  )!.id

  const hiddenStatusChangeResult = await send(
    SET_NOTIFICATION_STATUS,
    {notificationId: mentionId, status: 'UNREAD'},
    formerMemberAuth
  )

  expect(hiddenStatusChangeResult.setNotificationStatus.notification).toBeNull()
  expect(JSON.stringify(hiddenStatusChangeResult)).not.toContain(SECRET_TEXT)
  const mentionRow = await getKysely()
    .selectFrom('Notification')
    .select('status')
    .where('id', '=', mentionId)
    .executeTakeFirstOrThrow()
  expect(mentionRow.status).toBe('READ')
  const kickedOutMarkedRead = await send(
    SET_NOTIFICATION_STATUS,
    {notificationId: kickedOutId, status: 'READ'},
    formerMemberAuth
  )
  expect(kickedOutMarkedRead.setNotificationStatus.notification).toEqual({
    id: kickedOutId,
    status: 'READ'
  })
})

test('the digest counts only notifications the recipient can still see', async () => {
  const {owner, member, outsider, meetingId: meetingOnLeftTeam} = await setUpMention()
  await insertMentionCopy(meetingOnLeftTeam, member.userId, outsider.userId)
  await removeMember(owner, member)
  await getKysely()
    .updateTable('Notification')
    .set({status: 'READ'})
    .where('userId', '=', member.userId)
    .where('type', '=', 'KICKED_OUT')
    .execute()
  const recipient = await signUp()
  const meetingOnOwnTeam = await startTeamPrompt(recipient)
  await getKysely()
    .insertInto('Notification')
    .values({
      id: generateUID(),
      type: 'MEETING_STAGE_TIME_LIMIT_END',
      userId: recipient.userId,
      meetingId: meetingOnOwnTeam
    })
    .execute()
  const unreadRowsOfLeftAndOutside = await getKysely()
    .selectFrom('Notification')
    .select(['userId', 'type', 'meetingId'])
    .where('userId', 'in', [member.userId, outsider.userId])
    .where('status', '=', 'UNREAD')
    .where('createdAt', '>', new Date(Date.now() - ms('1d')))
    .execute()
  expect(unreadRowsOfLeftAndOutside).toHaveLength(2)
  expect(unreadRowsOfLeftAndOutside).toEqual(
    expect.arrayContaining([
      {userId: member.userId, type: 'DISCUSSION_MENTIONED', meetingId: meetingOnLeftTeam},
      {userId: outsider.userId, type: 'DISCUSSION_MENTIONED', meetingId: meetingOnLeftTeam}
    ])
  )

  const digest = await sendIntranet({query: SEND_BATCH_NOTIFICATION_EMAILS})

  expect(digest.errors).toBeUndefined()
  const digestEmails = digest.data.sendBatchNotificationEmails as string[]
  const emailsAmongTestUsers = digestEmails.filter((email) =>
    [recipient.email, member.email, outsider.email].includes(email)
  )
  expect(emailsAmongTestUsers).toEqual([recipient.email])
})

test('notifications of retired types never show, count, open or fill a page', async () => {
  const viewer = await signUp()
  const auth = {cookie: viewer.cookie}
  const unreadCountBefore = (await send(RETIRED_TYPES_PROBE, {retiredId: 'none'}, auth)).viewer
    .unreadNotificationCount
  const paymentRejected = {
    type: 'PAYMENT_REJECTED',
    orgId: viewer.orgId,
    brand: 'Visa',
    last4: 4242
  } as const
  const rowsNewestFirst: NotificationFixtureRow[] = [
    paymentRejected,
    {type: 'MENTIONED', senderName: 'Old mention', meetingName: 'Old retro'},
    paymentRejected,
    {
      type: 'TEAMS_LIMIT_REMINDER',
      orgId: viewer.orgId,
      orgName: 'Old org',
      scheduledLockAt: new Date('2023-10-28T00:00:00.000Z')
    },
    {type: 'TEAMS_LIMIT_EXCEEDED', orgId: viewer.orgId, orgName: 'Old org'},
    paymentRejected
  ]
  const insertedIds = await insertNotifications(
    viewer.userId,
    rowsNewestFirst.map((row, idx) => ({
      ...row,
      createdAt: new Date(Date.now() + (6 - idx) * 60_000)
    }))
  )
  const [newestLiveId, mentionedId, middleLiveId, reminderId, exceededId, oldestLiveId] =
    insertedIds
  const insertedIdsOf = (connection: {edges: {node: {id: string}}[]}) =>
    connection.edges.map(({node}) => node.id).filter((id) => insertedIds.includes(id))
  const liveIds = [newestLiveId, middleLiveId, oldestLiveId]

  const retiredProbe = (await send(RETIRED_TYPES_PROBE, {retiredId: mentionedId!}, auth)).viewer
  expect(insertedIdsOf(retiredProbe.notifications)).toEqual(liveIds)
  expect(insertedIdsOf(retiredProbe.notificationList)).toEqual(liveIds)
  expect(insertedIdsOf(retiredProbe.firstTwo)).toEqual([newestLiveId, middleLiveId])
  expect(retiredProbe.firstTwo.pageInfo.hasNextPage).toBe(true)
  expect(retiredProbe.unreadNotificationCount).toBe(unreadCountBefore + 3)
  expect(insertedIdsOf(retiredProbe.pinnedNotifications)).toEqual([])
  for (const retiredId of [mentionedId, reminderId, exceededId]) {
    expect((await send(RETIRED_TYPES_PROBE, {retiredId}, auth)).viewer.notification).toBeNull()
  }
})

test('notifications of retired types stay hidden from a viewer on no team', async () => {
  const viewer = await signUp()
  const insertedIds = await insertNotifications(viewer.userId, [
    {type: 'PAYMENT_REJECTED', orgId: viewer.orgId, brand: 'Visa', last4: 4242},
    {type: 'MENTIONED', senderName: 'Old mention', meetingName: 'Old retro'},
    {
      type: 'TEAMS_LIMIT_REMINDER',
      orgId: viewer.orgId,
      orgName: 'Old org',
      scheduledLockAt: new Date('2023-10-28T00:00:00.000Z')
    },
    {type: 'TEAMS_LIMIT_EXCEEDED', orgId: viewer.orgId, orgName: 'Old org'}
  ])
  const [liveId, mentionedId] = insertedIds
  const insertedIdsOf = (connection: {edges: {node: {id: string}}[]}) =>
    connection.edges.map(({node}) => node.id).filter((id) => insertedIds.includes(id))
  await getKysely()
    .updateTable('TeamMember')
    .set({isNotRemoved: false})
    .where('userId', '=', viewer.userId)
    .execute()

  const probeOnNoTeam = (
    await send(RETIRED_TYPES_PROBE, {retiredId: mentionedId!}, {cookie: viewer.cookie})
  ).viewer

  expect(insertedIdsOf(probeOnNoTeam.notifications)).toEqual([liveId])
  expect(insertedIdsOf(probeOnNoTeam.notificationList)).toEqual([liveId])
  expect(probeOnNoTeam.notification).toBeNull()
})
