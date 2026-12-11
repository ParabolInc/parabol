import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import {requestUntrusted} from '../../utils/fetchUntrusted'
import sendPushNotifications from '../sendPushNotifications'
import {clearVapidEnv, makeBrowserKeys, setVapidEnv} from './webPushTestKeys'

jest.mock('../../utils/fetchUntrusted', () => ({requestUntrusted: jest.fn()}))
const mockedRequest = jest.mocked(requestUntrusted)

const pg = getKysely()
const uid = generateUID()
const userId = `sendPushUser|${uid}`
const otherUserId = `sendPushOther|${uid}`
const browser = makeBrowserKeys()
const message = {title: 'Retro started', url: '/meet/abc', tag: 'meeting:abc'}
let restoreEnv: () => void

const answer = (status: number) =>
  ({status, ok: status < 300, body: null}) as Awaited<ReturnType<typeof requestUntrusted>>

const saveSubscription = (ofUserId: string, endpoint: string) =>
  pg
    .insertInto('PushSubscription')
    .values({userId: ofUserId, endpoint, p256dh: browser.p256dh, auth: browser.auth})
    .execute()

const readEndpoints = async () => {
  const subscriptions = await pg
    .selectFrom('PushSubscription')
    .select('endpoint')
    .where('userId', 'in', [userId, otherUserId])
    .orderBy('endpoint')
    .execute()
  return subscriptions.map(({endpoint}) => endpoint)
}

const chromeEndpoint = `https://fcm.googleapis.com/fcm/send/${uid}`
const firefoxEndpoint = `https://updates.push.services.mozilla.com/wpush/v2/${uid}`

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [userId, otherUserId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: 'Push Tester'
      }))
    )
    .execute()
})

beforeEach(() => {
  restoreEnv = setVapidEnv()
  mockedRequest.mockReset()
  mockedRequest.mockResolvedValue(answer(201))
})

afterEach(async () => {
  restoreEnv()
  await pg.deleteFrom('PushSubscription').where('userId', 'in', [userId, otherUserId]).execute()
})

afterAll(async () => {
  await pg.deleteFrom('User').where('id', 'in', [userId, otherUserId]).execute()
  await pg.destroy()
})

test('posts a signed, encrypted message to each browser of the users named, and to no one else', async () => {
  await saveSubscription(userId, chromeEndpoint)
  await saveSubscription(userId, firefoxEndpoint)
  await saveSubscription(otherUserId, `${chromeEndpoint}-other`)

  await sendPushNotifications([userId], message)

  expect(mockedRequest.mock.calls.map(([endpoint]) => endpoint).sort()).toEqual([
    chromeEndpoint,
    firefoxEndpoint
  ])
  const [, init] = mockedRequest.mock.calls.find(([endpoint]) => endpoint === chromeEndpoint)!
  expect(init).toMatchObject({
    method: 'POST',
    headers: {
      Authorization: expect.stringMatching(/^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/),
      'Content-Encoding': 'aes128gcm',
      TTL: '14400'
    }
  })
  expect(JSON.parse(browser.decrypt(init!.body as Buffer))).toEqual(message)
})

test.each([404, 410])('forgets a browser whose push service answers %i', async (status) => {
  await saveSubscription(userId, chromeEndpoint)
  await saveSubscription(userId, firefoxEndpoint)
  mockedRequest.mockImplementation(async (endpoint) =>
    answer(endpoint === chromeEndpoint ? status : 201)
  )

  await sendPushNotifications([userId], message)

  expect(await readEndpoints()).toEqual([firefoxEndpoint])
})

test('keeps a browser whose push service is having trouble, and does not throw', async () => {
  await saveSubscription(userId, chromeEndpoint)
  await saveSubscription(userId, firefoxEndpoint)
  mockedRequest.mockImplementation(async (endpoint) => {
    if (endpoint === chromeEndpoint) throw new Error('socket hang up')
    return answer(503)
  })

  await expect(sendPushNotifications([userId], message)).resolves.toBeUndefined()

  expect(await readEndpoints()).toEqual([chromeEndpoint, firefoxEndpoint])
})

test('never posts to a saved address that is not a push service', async () => {
  await saveSubscription(userId, 'https://internal.example.com/hook')

  await sendPushNotifications([userId], message)

  expect(mockedRequest).not.toHaveBeenCalled()
})

test('sends nothing from a server without keys, or to nobody', async () => {
  await saveSubscription(userId, chromeEndpoint)

  await sendPushNotifications([], message)
  clearVapidEnv()
  await sendPushNotifications([userId], message)

  expect(mockedRequest).not.toHaveBeenCalled()
})
