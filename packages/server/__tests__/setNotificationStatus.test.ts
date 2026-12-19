import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {sendPublic, signUp, subscribeToNotifications} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {
  type Auth,
  impersonationTokenFor,
  insertNotifications,
  insertSessionUser,
  LIMITED_TOKEN_ERROR,
  notificationIdOf,
  removeMember,
  SECRET_TEXT,
  send,
  setUpMention,
  startTeamPrompt,
  type TestUser,
  tokenFor,
  waitForNotificationPayload
} from './notificationFixtures'

afterAll(() => getKysely().destroy())

const SET_STATUS = `
  mutation SetNotificationStatusMany(
    $notificationId: ID
    $notificationIds: [ID!]
    $before: DateTime
    $status: NotificationStatusEnum!
  ) {
    setNotificationStatus(
      notificationId: $notificationId
      notificationIds: $notificationIds
      before: $before
      status: $status
    ) {
      notification { id status }
      notifications { id status }
      user { id unreadNotificationCount }
    }
  }
`
const STATUS_SUBSCRIPTION = `
  subscription SetNotificationStatusHeard {
    notificationSubscription {
      fieldName
      SetNotificationStatusPayload {
        notification { id status }
        notifications { id status }
        user { id unreadNotificationCount }
      }
    }
  }
`
const UNREAD_NOTIFICATION_COUNT = `
  query SetNotificationStatusUnreadCount {
    viewer {
      unreadNotificationCount
    }
  }
`
const setStatus = (variables: Record<string, unknown>, auth: Auth) =>
  sendPublic({query: SET_STATUS, variables, ...auth})
const statusOf = async (id: string) =>
  (
    await getKysely()
      .selectFrom('Notification')
      .select('status')
      .where('id', '=', id)
      .executeTakeFirstOrThrow()
  ).status
const idsOf = (rows: {id: string}[]) => rows.map(({id}) => id).sort()
const archivedRow = (
  viewer: TestUser,
  other: TestUser,
  status: 'UNREAD' | 'READ' | 'CLICKED',
  minutesAgo = 0
) => ({
  type: 'TEAM_ARCHIVED' as const,
  teamId: viewer.teamId,
  archivorUserId: other.userId,
  status,
  createdAt: new Date(Date.now() - minutesAgo * 60_000)
})
const oneMinuteFromNow = () => new Date(Date.now() + 60_000).toISOString()

type StatusPayload = {
  notification: {id: string; status: string} | null
  notifications: {id: string; status: string}[]
  user: {id: string; unreadNotificationCount: number}
}

test('marks one notification read and returns the new count', async () => {
  const viewer = await signUp()
  const other = await insertSessionUser('Other')
  const unreadIds = await insertNotifications(viewer.userId, [
    archivedRow(viewer, other, 'UNREAD'),
    archivedRow(viewer, other, 'UNREAD'),
    archivedRow(viewer, other, 'UNREAD')
  ])

  const res = await setStatus(
    {notificationId: unreadIds[0], status: 'READ'},
    {cookie: viewer.cookie}
  )

  expect(res.errors).toBeUndefined()
  expect(res.data.setNotificationStatus).toEqual({
    notification: {id: unreadIds[0], status: 'READ'},
    notifications: [{id: unreadIds[0], status: 'READ'}],
    user: {id: viewer.userId, unreadNotificationCount: 2}
  })
})

test('marks the listed notifications and returns only the ones it changed', async () => {
  const viewer = await signUp()
  const other = await insertSessionUser('Other')
  const [firstUnreadId, secondUnreadId, readId] = await insertNotifications(viewer.userId, [
    archivedRow(viewer, other, 'UNREAD'),
    archivedRow(viewer, other, 'UNREAD'),
    archivedRow(viewer, other, 'READ')
  ])

  const res = await setStatus(
    {notificationIds: [firstUnreadId, secondUnreadId, readId], status: 'READ'},
    {cookie: viewer.cookie}
  )

  expect(res.errors).toBeUndefined()
  const payload: StatusPayload = res.data.setNotificationStatus
  expect(payload.notification).toBeNull()
  expect(idsOf(payload.notifications)).toEqual([firstUnreadId, secondUnreadId].sort())
  expect(payload.user.unreadNotificationCount).toBe(0)
  expect(await Promise.all([firstUnreadId!, secondUnreadId!, readId!].map(statusOf))).toEqual([
    'READ',
    'READ',
    'READ'
  ])
})

test('marks every unread notification before the time read and leaves clicked ones clicked', async () => {
  const viewer = await signUp()
  const other = await insertSessionUser('Other')
  const [oldestUnreadId, olderUnreadId, oldClickedId, newUnreadId] = await insertNotifications(
    viewer.userId,
    [
      archivedRow(viewer, other, 'UNREAD', 120),
      archivedRow(viewer, other, 'UNREAD', 60),
      archivedRow(viewer, other, 'CLICKED', 90),
      archivedRow(viewer, other, 'UNREAD', 1)
    ]
  )

  const res = await setStatus(
    {before: new Date(Date.now() - 30 * 60_000).toISOString(), status: 'READ'},
    {cookie: viewer.cookie}
  )

  expect(res.errors).toBeUndefined()
  const payload: StatusPayload = res.data.setNotificationStatus
  expect(idsOf(payload.notifications)).toEqual([oldestUnreadId, olderUnreadId].sort())
  expect(await statusOf(oldClickedId!)).toBe('CLICKED')
  expect(await statusOf(newUnreadId!)).toBe('UNREAD')
  expect(payload.user.unreadNotificationCount).toBe(1)
})

test('mark all clears an unread notification whose details no longer load', async () => {
  const viewer = await signUp()
  const other = await insertSessionUser('Other')
  const meetingId = await startTeamPrompt(viewer)
  const [brokenId] = await insertNotifications(viewer.userId, [
    {type: 'RESPONSE_REPLIED', meetingId, authorId: other.userId, status: 'UNREAD'}
  ])
  const countBefore = await send(UNREAD_NOTIFICATION_COUNT, {}, {cookie: viewer.cookie})
  expect(countBefore.viewer.unreadNotificationCount).toBe(1)

  const res = await setStatus({before: oneMinuteFromNow(), status: 'READ'}, {cookie: viewer.cookie})

  expect(res.errors).toBeUndefined()
  expect(res.data.setNotificationStatus.notifications).toEqual([{id: brokenId, status: 'READ'}])
  expect(res.data.setNotificationStatus.user.unreadNotificationCount).toBe(0)
})

test('reading a clicked notification keeps it clicked', async () => {
  const viewer = await signUp()
  const other = await insertSessionUser('Other')
  const [clickedId] = await insertNotifications(viewer.userId, [
    archivedRow(viewer, other, 'CLICKED')
  ])

  const markedById = await setStatus(
    {notificationId: clickedId, status: 'READ'},
    {cookie: viewer.cookie}
  )
  const markedByList = await setStatus(
    {notificationIds: [clickedId], status: 'READ'},
    {cookie: viewer.cookie}
  )

  expect(markedById.data.setNotificationStatus.notification).toEqual({
    id: clickedId,
    status: 'CLICKED'
  })
  expect(markedById.data.setNotificationStatus.notifications).toEqual([])
  expect(markedByList.data.setNotificationStatus.notifications).toEqual([])
  expect(await statusOf(clickedId!)).toBe('CLICKED')
})

test('the same call twice changes nothing the second time', async () => {
  const viewer = await signUp()
  const other = await insertSessionUser('Other')
  const unreadIds = await insertNotifications(viewer.userId, [
    archivedRow(viewer, other, 'UNREAD'),
    archivedRow(viewer, other, 'UNREAD')
  ])
  const variables = {before: oneMinuteFromNow(), status: 'READ'}

  const firstResult = await setStatus(variables, {cookie: viewer.cookie})
  const repeatedResult = await setStatus(variables, {cookie: viewer.cookie})

  expect(idsOf(firstResult.data.setNotificationStatus.notifications)).toEqual(unreadIds.sort())
  expect(repeatedResult.errors).toBeUndefined()
  expect(repeatedResult.data.setNotificationStatus.notifications).toEqual([])
  expect(repeatedResult.data.setNotificationStatus.user.unreadNotificationCount).toBe(0)
})

test("someone else's ids are ignored", async () => {
  const viewer = await signUp()
  const other = await insertSessionUser('Other')
  const othersIds = await insertNotifications(other.userId, [
    archivedRow(other, viewer, 'UNREAD'),
    archivedRow(other, viewer, 'UNREAD')
  ])

  const markedByList = await setStatus(
    {notificationIds: othersIds, status: 'READ'},
    {cookie: viewer.cookie}
  )
  const markedByTime = await setStatus(
    {before: oneMinuteFromNow(), status: 'READ'},
    {cookie: viewer.cookie}
  )

  expect(markedByList.data.setNotificationStatus.notifications).toEqual([])
  expect(markedByTime.data.setNotificationStatus.notifications).toEqual([])
  expect(await Promise.all(othersIds.map(statusOf))).toEqual(['UNREAD', 'UNREAD'])
})

test('a notification about a team the viewer left stays as it is', async () => {
  const {owner, member} = await setUpMention()
  await removeMember(owner, member)
  const kickedOutId = await notificationIdOf(member.userId, 'KICKED_OUT')
  const mentionId = await notificationIdOf(member.userId, 'DISCUSSION_MENTIONED')

  const markedReadResult = await setStatus(
    {before: oneMinuteFromNow(), status: 'READ'},
    {bearerToken: await tokenFor(member.userId)}
  )

  expect(markedReadResult.errors).toBeUndefined()
  const payload: StatusPayload = markedReadResult.data.setNotificationStatus
  expect(idsOf(payload.notifications)).toEqual([kickedOutId])
  expect(JSON.stringify(markedReadResult)).not.toContain(SECRET_TEXT)
  expect(await statusOf(mentionId)).toBe('UNREAD')
  expect(payload.user.unreadNotificationCount).toBe(0)
})

test('the arguments name exactly one way to pick notifications', async () => {
  const viewer = await signUp()
  const other = await insertSessionUser('Other')
  const [unreadId] = await insertNotifications(viewer.userId, [
    archivedRow(viewer, other, 'UNREAD')
  ])
  const now = new Date().toISOString()
  const refusedCalls = [
    {
      variables: {status: 'READ'},
      message: 'Give exactly one of notificationId, notificationIds and before'
    },
    {
      variables: {notificationIds: [unreadId], before: now, status: 'READ'},
      message: 'Give exactly one of notificationId, notificationIds and before'
    },
    {variables: {before: now, status: 'CLICKED'}, message: 'before only marks notifications read'},
    {
      variables: {notificationIds: Array.from({length: 501}, () => generateUID()), status: 'READ'},
      message: 'Give at most 500 notificationIds'
    },
    {
      variables: {notificationIds: ['no\u0000Such'], status: 'READ'},
      message: 'An id contains an invalid character'
    }
  ]

  for (const {variables, message} of refusedCalls) {
    const refusedResult = await setStatus(variables, {cookie: viewer.cookie})
    expect(refusedResult.errors?.[0]).toMatchObject({
      message,
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const emptyListResult = await setStatus(
    {notificationIds: [], status: 'READ'},
    {cookie: viewer.cookie}
  )
  expect(emptyListResult.errors).toBeUndefined()
  expect(emptyListResult.data.setNotificationStatus.notifications).toEqual([])
  expect(await statusOf(unreadId!)).toBe('UNREAD')
})

test('a call with no session is refused', async () => {
  const res = await sendPublic({
    query: SET_STATUS,
    variables: {before: new Date().toISOString(), status: 'READ'}
  })

  expect(res.errors?.[0]).toMatchObject({
    message: 'Not signed in',
    extensions: {code: 'UNAUTHENTICATED'}
  })
})

test('other tabs hear what changed and the new count', async () => {
  const viewer = await signUp()
  const other = await insertSessionUser('Other')
  const [markedId, laterMarkedId] = await insertNotifications(viewer.userId, [
    archivedRow(viewer, other, 'UNREAD'),
    archivedRow(viewer, other, 'UNREAD')
  ])
  const {socket, waitFor, messages} = await subscribeToNotifications(
    await tokenFor(viewer.userId),
    STATUS_SUBSCRIPTION
  )

  await setStatus({notificationIds: [markedId], status: 'READ'}, {cookie: viewer.cookie})
  const heardPayload = await waitForNotificationPayload<StatusPayload>(
    waitFor,
    'SetNotificationStatusPayload'
  )
  expect(heardPayload).toEqual({
    notification: null,
    notifications: [{id: markedId, status: 'READ'}],
    user: {id: viewer.userId, unreadNotificationCount: 1}
  })

  await setStatus({notificationIds: [markedId], status: 'READ'}, {cookie: viewer.cookie})
  await setStatus({notificationIds: [laterMarkedId], status: 'READ'}, {cookie: viewer.cookie})
  await waitForNotificationPayload<StatusPayload>(
    waitFor,
    'SetNotificationStatusPayload',
    ({notifications}) => notifications[0]?.id === laterMarkedId
  )
  socket.close()
  const statusPayloadsHeard = messages.flatMap(({type, payload}) => {
    const subscriptionPayload = payload?.data?.notificationSubscription
    return type === 'next' && subscriptionPayload?.fieldName === 'SetNotificationStatusPayload'
      ? [subscriptionPayload.SetNotificationStatusPayload as StatusPayload]
      : []
  })
  expect(statusPayloadsHeard.map(({notifications}) => notifications)).toEqual([
    [{id: markedId, status: 'READ'}],
    [{id: laterMarkedId, status: 'READ'}]
  ])
})

test("someone else's id, an unknown id and a NUL id get the same error", async () => {
  const viewer = await signUp()
  const other = await insertSessionUser('Other')
  const [othersId] = await insertNotifications(other.userId, [archivedRow(other, viewer, 'UNREAD')])

  for (const notificationId of [othersId, 'noSuchNotification', 'no\u0000Such']) {
    const notFoundResult = await setStatus(
      {notificationId, status: 'READ'},
      {cookie: viewer.cookie}
    )
    expect(notFoundResult.errors?.[0]).toMatchObject({
      message: 'Notification not found',
      extensions: {code: 'NOT_FOUND'}
    })
  }
  expect(await statusOf(othersId!)).toBe('UNREAD')
})

test('a token limited to a team is refused whichever way it picks', async () => {
  const viewer = await signUp()
  const other = await insertSessionUser('Other')
  const [ownId] = await insertNotifications(viewer.userId, [archivedRow(viewer, other, 'UNREAD')])
  const limitedToken = await createPersonalAccessToken(['USERS_WRITE', 'USERS_READ'], {
    cookie: viewer.cookie,
    grantedTeamIds: [viewer.teamId],
    grantedOrgIds: []
  })

  for (const selector of [
    {notificationId: ownId},
    {notificationIds: [ownId]},
    {before: oneMinuteFromNow()}
  ]) {
    const limitedTokenResult = await setStatus(
      {...selector, status: 'READ'},
      {bearerToken: limitedToken}
    )
    expect(limitedTokenResult.errors?.[0]).toMatchObject(LIMITED_TOKEN_ERROR)
  }
  expect(await statusOf(ownId!)).toBe('UNREAD')
})

test('an impersonation session is refused whichever way it picks', async () => {
  const viewer = await signUp()
  const other = await insertSessionUser('Other')
  const [ownId] = await insertNotifications(viewer.userId, [archivedRow(viewer, other, 'UNREAD')])
  const [othersId] = await insertNotifications(other.userId, [archivedRow(other, viewer, 'UNREAD')])
  const impersonationAuth = {bearerToken: await impersonationTokenFor(viewer.userId)}
  const IMPERSONATION_ERROR = {
    message: 'An impersonation session cannot do this',
    extensions: {code: 'FORBIDDEN'}
  }

  for (const variables of [
    {notificationId: ownId, status: 'CLICKED'},
    {notificationIds: [ownId], status: 'READ'},
    {before: oneMinuteFromNow(), status: 'READ'},
    {notificationId: othersId, status: 'READ'}
  ]) {
    const impersonationResult = await setStatus(variables, impersonationAuth)
    expect(impersonationResult.errors?.[0]).toMatchObject(IMPERSONATION_ERROR)
  }
  expect(await Promise.all([ownId!, othersId!].map(statusOf))).toEqual(['UNREAD', 'UNREAD'])
})

test("the person's own token and an unrestricted access token still mark", async () => {
  const viewer = await signUp()
  const other = await insertSessionUser('Other')
  const [firstId, secondId, oldId] = await insertNotifications(viewer.userId, [
    archivedRow(viewer, other, 'UNREAD'),
    archivedRow(viewer, other, 'UNREAD'),
    archivedRow(viewer, other, 'UNREAD', 60)
  ])
  const [othersId] = await insertNotifications(other.userId, [archivedRow(other, viewer, 'UNREAD')])
  const ownAuth = {bearerToken: await tokenFor(viewer.userId)}
  const unrestrictedToken = await createPersonalAccessToken(['USERS_WRITE', 'USERS_READ'], {
    cookie: viewer.cookie
  })

  const markedById = await setStatus({notificationId: firstId, status: 'CLICKED'}, ownAuth)
  expect(markedById.data.setNotificationStatus.notifications).toEqual([
    {id: firstId, status: 'CLICKED'}
  ])
  const markedByList = await setStatus(
    {notificationIds: [secondId], status: 'READ'},
    {bearerToken: unrestrictedToken}
  )
  expect(markedByList.data.setNotificationStatus.notifications).toEqual([
    {id: secondId, status: 'READ'}
  ])
  const markedByTime = await setStatus({before: oneMinuteFromNow(), status: 'READ'}, ownAuth)
  expect(markedByTime.data.setNotificationStatus.notifications).toEqual([
    {id: oldId, status: 'READ'}
  ])
  expect(markedByTime.data.setNotificationStatus.user.unreadNotificationCount).toBe(0)
  expect(await statusOf(othersId!)).toBe('UNREAD')
})
