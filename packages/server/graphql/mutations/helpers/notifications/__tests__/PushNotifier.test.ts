import {getNewDataLoader} from '../../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../../generateUID'
import {setVapidEnv} from '../../../../../notifications/__tests__/webPushTestKeys'
import sendPushNotificationsReal from '../../../../../notifications/sendPushNotifications'
import setNotificationWay from '../../../../../notifications/setNotificationWay'
import getKysely from '../../../../../postgres/getKysely'
import type {DataLoaderWorker} from '../../../../graphql'
import {PushNotifier} from '../PushNotifier'

jest.mock('../../../../../notifications/sendPushNotifications', () => ({
  __esModule: true,
  default: jest.fn()
}))
jest.mock('../../../../../dataloader/getNewDataLoader', () => {
  const actual = jest.requireActual('../../../../../dataloader/getNewDataLoader')
  return {...actual, getNewDataLoader: jest.fn(actual.getNewDataLoader)}
})
const sendPushNotifications = jest.mocked(sendPushNotificationsReal)
const {getNewDataLoader: actualGetNewDataLoader} = jest.requireActual<
  typeof import('../../../../../dataloader/getNewDataLoader')
>('../../../../../dataloader/getNewDataLoader')

const pg = getKysely()
const uid = generateUID()
const orgId = `pushNotifierOrg|${uid}`
const teamId = `pushNotifierTeam|${uid}`
const meetingId = `pushNotifierMeeting|${uid}`
const seriesMeetingId = `pushNotifierSeriesMeeting|${uid}`
const facilitatorId = `pushNotifierFacilitator|${uid}`
const memberId = `pushNotifierMember|${uid}`
const mutedMemberId = `pushNotifierMuted|${uid}`
const formerMemberId = `pushNotifierFormer|${uid}`
const userIds = [facilitatorId, memberId, mutedMemberId, formerMemberId]
// the notifier reads through its own loader, so the caller's is never touched
const callerDataLoader = {} as DataLoaderWorker
let restoreEnv: () => void
let meetingSeriesId: number

const pushedUserIds = () =>
  sendPushNotifications.mock.calls.flatMap(([recipientUserIds]) => recipientUserIds).sort()

const runPush = async (startPush: () => Promise<void>) => {
  const pushFinished = new Promise<void>((resolve) => {
    jest.mocked(getNewDataLoader).mockImplementationOnce((source) => {
      const pushDataLoader = actualGetNewDataLoader(source)
      const dispose = pushDataLoader.dispose.bind(pushDataLoader)
      jest.spyOn(pushDataLoader, 'dispose').mockImplementation(() => {
        dispose()
        resolve()
      })
      return pushDataLoader
    })
  })
  await startPush()
  await pushFinished
}

const meetingRow = (id: string) => ({
  id,
  teamId,
  facilitatorStageId: 'stage1',
  meetingType: 'retrospective' as const,
  name: 'Sprint 12 retro',
  meetingCount: 1,
  meetingNumber: 1,
  facilitatorUserId: facilitatorId,
  phases: JSON.stringify([])
})

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      userIds.map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: 'Push Tester'
      }))
    )
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Push Notifier Org'}).execute()
  await pg.insertInto('Team').values({id: teamId, name: 'Push Notifier Team', orgId}).execute()
  await pg
    .insertInto('TeamMember')
    .values(
      userIds.map((userId) => ({
        id: `${userId}::${teamId}`,
        userId,
        teamId,
        isNotRemoved: userId !== formerMemberId,
        isNotificationMuted: userId === mutedMemberId
      }))
    )
    .execute()
  const meetingSeries = await pg
    .insertInto('MeetingSeries')
    .values({
      meetingType: 'retrospective',
      title: 'Weekly retro',
      recurrenceRule: 'DTSTART:20261201T170000Z\nRRULE:FREQ=WEEKLY',
      duration: 60,
      teamId,
      facilitatorId
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  meetingSeriesId = meetingSeries.id
  await pg
    .insertInto('NewMeeting')
    .values([meetingRow(meetingId), {...meetingRow(seriesMeetingId), meetingSeriesId}])
    .execute()
})

beforeEach(() => {
  restoreEnv = setVapidEnv()
  sendPushNotifications.mockReset()
})

afterEach(async () => {
  restoreEnv()
  await pg.deleteFrom('NotificationPreference').where('userId', 'in', userIds).execute()
})

afterAll(async () => {
  await pg.deleteFrom('NewMeeting').where('id', 'in', [meetingId, seriesMeetingId]).execute()
  await pg.deleteFrom('MeetingSeries').where('id', '=', meetingSeriesId).execute()
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', userIds).execute()
  await pg.destroy()
})

test('a meeting starting is pushed to its team, apart from who started it, who muted it and who left', async () => {
  await runPush(() => PushNotifier.startMeeting(callerDataLoader, meetingId, teamId))

  expect(pushedUserIds()).toEqual([memberId])
  expect(sendPushNotifications).toHaveBeenCalledWith([memberId], {
    title: 'Sprint 12 retro started',
    url: `/meet/${meetingId}`,
    tag: `meeting:${meetingId}`
  })
})

test('a recurring meeting starts by itself, so its facilitator hears too', async () => {
  await runPush(() => PushNotifier.startMeeting(callerDataLoader, seriesMeetingId, teamId))

  expect(pushedUserIds()).toEqual([facilitatorId, memberId].sort())
})

test('a meeting ending is off by default and reaches whoever turned it on', async () => {
  await runPush(() => PushNotifier.endMeeting(callerDataLoader, meetingId, teamId))
  expect(pushedUserIds()).toEqual([])

  await setNotificationWay({
    userId: facilitatorId,
    teamId: null,
    event: 'meetingEnd',
    way: 'push',
    isOn: true
  })
  await runPush(() => PushNotifier.endMeeting(callerDataLoader, meetingId, teamId))

  expect(pushedUserIds()).toEqual([facilitatorId])
  expect(sendPushNotifications).toHaveBeenCalledWith(
    [facilitatorId],
    expect.objectContaining({url: `/new-summary/${meetingId}`})
  )
})

test('a standup response is not pushed to the person who posted it', async () => {
  await Promise.all(
    [facilitatorId, memberId].map((userId) =>
      setNotificationWay({
        userId,
        teamId,
        event: 'STANDUP_RESPONSE_SUBMITTED',
        way: 'push',
        isOn: true
      })
    )
  )

  await runPush(() =>
    PushNotifier.standupResponseSubmitted(callerDataLoader, meetingId, teamId, memberId)
  )

  expect(pushedUserIds()).toEqual([facilitatorId])
})

test('a member who turned meeting starts off for this team gets none', async () => {
  await setNotificationWay({
    userId: memberId,
    teamId,
    event: 'meetingStart',
    way: 'push',
    isOn: false
  })

  await runPush(() => PushNotifier.startMeeting(callerDataLoader, meetingId, teamId))

  expect(pushedUserIds()).toEqual([])
})
