import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import {CipherId} from '../../utils/CipherId'
import insertAndPublishNotifications from '../insertAndPublishNotifications'
import {isDeliverable} from '../notificationEventWays'
import sendNotificationPushes from '../sendNotificationPushes'
import sendPushNotificationsReal from '../sendPushNotifications'
import setNotificationWay from '../setNotificationWay'
import {clearVapidEnv, setVapidEnv} from './webPushTestKeys'

jest.mock('../sendPushNotifications', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../utils/publish', () => ({__esModule: true, default: jest.fn()}))
const sendPushNotifications = jest.mocked(sendPushNotificationsReal)

const pg = getKysely()
const uid = generateUID()
const orgId = `notifPushOrg|${uid}`
const teamId = `notifPushTeam|${uid}`
const meetingId = `notifPushMeeting|${uid}`
const userId = `notifPushUser|${uid}`
let restoreEnv: () => void

const mention = {type: 'TASK_INVOLVES' as const, involvement: 'MENTIONEE' as const, userId, teamId}
const assignment = {...mention, involvement: 'ASSIGNEE' as const}

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values({
      id: userId,
      email: `${userId}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: 'Push Tester'
    })
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Push Org'}).execute()
  await pg.insertInto('Team').values({id: teamId, name: 'Push Team', orgId}).execute()
  await pg
    .insertInto('TeamMember')
    .values({id: `${userId}::${teamId}`, userId, teamId})
    .execute()
  await pg
    .insertInto('NewMeeting')
    .values({
      id: meetingId,
      teamId,
      facilitatorStageId: 'stage1',
      meetingType: 'retrospective',
      name: 'Sprint 12 retro',
      meetingCount: 1,
      meetingNumber: 1,
      phases: JSON.stringify([])
    })
    .execute()
})

beforeEach(() => {
  restoreEnv = setVapidEnv()
  sendPushNotifications.mockReset()
})

afterEach(async () => {
  restoreEnv()
  await pg.deleteFrom('NotificationPreference').where('userId', '=', userId).execute()
  await pg.deleteFrom('Notification').where('userId', '=', userId).execute()
  await pg
    .updateTable('TeamMember')
    .set({isNotificationMuted: false})
    .where('userId', '=', userId)
    .execute()
})

afterAll(async () => {
  await pg.deleteFrom('NewMeeting').where('id', '=', meetingId).execute()
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', '=', userId).execute()
  await pg.destroy()
})

test('a mention is pushed by default, naming the meeting it happened in', async () => {
  await sendNotificationPushes([{type: 'RESPONSE_REPLIED', userId, meetingId}])

  expect(sendPushNotifications).toHaveBeenCalledWith([userId], {
    title: 'Someone replied to you',
    body: 'Sprint 12 retro',
    url: `/meet/${meetingId}`,
    tag: `MENTIONED:${meetingId}`
  })
})

test('an event that is off by default is pushed once the user turns it on', async () => {
  await sendNotificationPushes([assignment])
  expect(sendPushNotifications).not.toHaveBeenCalled()

  await setNotificationWay({userId, teamId: null, event: 'TASK_ASSIGNED', way: 'push', isOn: true})
  await sendNotificationPushes([assignment])

  expect(sendPushNotifications).toHaveBeenCalledWith([userId], {
    title: 'A task was assigned to you',
    url: '/me/tasks',
    tag: 'TASK_ASSIGNED:'
  })
})

test('a page share links to the page', async () => {
  await setNotificationWay({userId, teamId: null, event: 'PAGE_SHARED', way: 'push', isOn: true})

  await sendNotificationPushes([{type: 'PAGE_ACCESS_GRANTED', userId, pageId: 4242}])

  expect(sendPushNotifications).toHaveBeenCalledWith(
    [userId],
    expect.objectContaining({url: `/pages/${CipherId.encrypt(4242)}`})
  )
})

test('a muted team pushes nothing', async () => {
  await pg
    .updateTable('TeamMember')
    .set({isNotificationMuted: true})
    .where('userId', '=', userId)
    .execute()

  await sendNotificationPushes([mention])

  expect(sendPushNotifications).not.toHaveBeenCalled()
})

test('push turned off for the event pushes nothing, on that team or on all teams', async () => {
  await setNotificationWay({userId, teamId, event: 'MENTIONED', way: 'push', isOn: false})
  await sendNotificationPushes([mention])
  expect(sendPushNotifications).not.toHaveBeenCalled()

  await sendNotificationPushes([{...mention, teamId: null}])
  expect(sendPushNotifications).toHaveBeenCalledTimes(1)
})

test('a notification that belongs to no event users choose is never pushed', async () => {
  await sendNotificationPushes([{type: 'PROMPT_TO_JOIN_ORG', userId}])

  expect(sendPushNotifications).not.toHaveBeenCalled()
})

test('turning the app way off stops the in-app notification and leaves the push', async () => {
  await setNotificationWay({userId, teamId: null, event: 'MENTIONED', way: 'app', isOn: false})
  const pushSent = new Promise<void>((resolve) => {
    sendPushNotifications.mockImplementationOnce(async () => {
      resolve()
    })
  })

  const insertedNotifications = await insertAndPublishNotifications([
    {...mention, id: generateUID()}
  ])
  await pushSent

  expect(insertedNotifications).toEqual([])
  expect(sendPushNotifications).toHaveBeenCalledWith(
    [userId],
    expect.objectContaining({title: 'You were mentioned'})
  )
})

test('a server without keys offers no push and pushes nothing', async () => {
  expect(isDeliverable('MENTIONED', 'push')).toBe(true)
  clearVapidEnv()

  await sendNotificationPushes([mention])

  expect(isDeliverable('MENTIONED', 'push')).toBe(false)
  expect(isDeliverable('MENTIONED', 'app')).toBe(true)
  expect(sendPushNotifications).not.toHaveBeenCalled()
})
