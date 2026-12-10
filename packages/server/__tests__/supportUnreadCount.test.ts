import getKysely from '../postgres/getKysely'
import doc from '../support/__tests__/doc'
import SupportMessageId from '../support/SupportMessageId'
import SupportThreadId from '../support/SupportThreadId'
import {createPatBearerToken, sendPublic, subscribeToNotifications} from './common'
import {insertNotifications, waitForNotificationPayload} from './notificationFixtures'
import {
  ADD,
  allGrants,
  getSocketToken,
  seedForNewCustomer,
  superUserCookie
} from './supportTestHelpers'

afterAll(async () => {
  await getKysely().destroy()
})

const UNREAD_NOTIFICATION_COUNT = `query SupportUnreadNotificationCount { viewer { unreadNotificationCount } }`

const SEEN_AND_COUNT = `mutation SetSupportThreadSeenAndCount($threadId: ID!, $messageId: ID!) { setSupportThreadSeen(threadId: $threadId, messageId: $messageId) { thread { id unreadCount } user { id unreadNotificationCount } } }`

const MESSAGE_ADDED_SUBSCRIPTION = `subscription SupportUnreadCountSubscription { notificationSubscription { fieldName AddSupportMessagePayload { thread { id unreadCount } user { id unreadNotificationCount } } } }`

const readCount = async (credentials: {cookie?: string; bearerToken?: string}) => {
  const res = await sendPublic({query: UNREAD_NOTIFICATION_COUNT, ...credentials})
  expect(res.errors).toBeUndefined()
  return res.data.viewer.unreadNotificationCount as number
}

const seedCustomerWithOneNotification = async () => {
  const seeded = await seedForNewCustomer()
  const {customer, staff} = seeded
  await insertNotifications(customer.userId, [
    {type: 'TEAM_ARCHIVED', teamId: customer.teamId, archivorUserId: staff.userId, status: 'UNREAD'}
  ])
  return seeded
}

test("a personal access token's count leaves support out", async () => {
  const {customer} = await seedCustomerWithOneNotification()
  const bearerToken = await createPatBearerToken(customer.cookie, ['USERS_READ'], allGrants)

  expect(await readCount({cookie: customer.cookie})).toBe(2)
  expect(await readCount({bearerToken})).toBe(1)
})

test("addSupportMessage from staff publishes the customer's new count", async () => {
  const {customer, staff, threadId} = await seedCustomerWithOneNotification()
  const {socket, waitFor} = await subscribeToNotifications(
    getSocketToken(customer.cookie),
    MESSAGE_ADDED_SUBSCRIPTION
  )

  const added = await sendPublic({
    query: ADD,
    variables: {threadId: SupportThreadId.join(threadId), content: doc('One more thing')},
    cookie: superUserCookie(staff)
  })
  const heard = await waitForNotificationPayload(waitFor, 'AddSupportMessagePayload')
  socket.close()

  expect(added.errors).toBeUndefined()
  expect(heard).toEqual({
    thread: {id: SupportThreadId.join(threadId), unreadCount: 2},
    user: {id: customer.userId, unreadNotificationCount: 3}
  })
  expect(await readCount({cookie: customer.cookie})).toBe(3)
}, 30_000)

test('setSupportThreadSeen returns the lower count', async () => {
  const {customer, threadId, staffReplyId} = await seedCustomerWithOneNotification()
  expect(await readCount({cookie: customer.cookie})).toBe(2)

  const seen = await sendPublic({
    query: SEEN_AND_COUNT,
    variables: {
      threadId: SupportThreadId.join(threadId),
      messageId: SupportMessageId.join(staffReplyId)
    },
    cookie: customer.cookie
  })

  expect(seen.errors).toBeUndefined()
  expect(seen.data.setSupportThreadSeen).toEqual({
    thread: {id: SupportThreadId.join(threadId), unreadCount: 0},
    user: {id: customer.userId, unreadNotificationCount: 1}
  })
  expect(await readCount({cookie: customer.cookie})).toBe(1)
})
