import type {GraphQLResolveInfo} from 'graphql'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import {
  clearVapidEnv,
  makeBrowserKeys,
  setVapidEnv
} from '../../../../notifications/__tests__/webPushTestKeys'
import getKysely from '../../../../postgres/getKysely'
import type {GQLContext} from '../../../graphql'
import addPushSubscription from '../addPushSubscription'
import removePushSubscription from '../removePushSubscription'

const pg = getKysely()
const uid = generateUID()
const userId = `pushSubscriptionUser|${uid}`
const otherUserId = `pushSubscriptionOther|${uid}`
const info = {} as GraphQLResolveInfo
const {decrypt: _decrypt, ...browserKeys} = makeBrowserKeys()
const endpoint = `https://fcm.googleapis.com/fcm/send/${uid}`
let restoreEnv: () => void

if (typeof addPushSubscription !== 'function' || typeof removePushSubscription !== 'function') {
  throw new Error('resolvers must be functions')
}
const addResolver = addPushSubscription
const removeResolver = removePushSubscription

const makeContext = (viewerId: string) => {
  const dataLoader = getNewDataLoader('pushSubscriptions.test')
  const context = {authToken: new AuthToken({sub: viewerId, tms: []}), dataLoader} as GQLContext
  return {context, dataLoader}
}

const subscribe = async (
  viewerId: string,
  subscription: Partial<typeof browserKeys> & {endpoint?: string} = {}
) => {
  const {context, dataLoader} = makeContext(viewerId)
  try {
    return await addResolver({}, {endpoint, ...browserKeys, ...subscription}, context, info)
  } finally {
    dataLoader.dispose()
  }
}

const unsubscribe = async (viewerId: string, subscriptionEndpoint: string) => {
  const {context, dataLoader} = makeContext(viewerId)
  try {
    return await removeResolver({}, {endpoint: subscriptionEndpoint}, context, info)
  } finally {
    dataLoader.dispose()
  }
}

const readSubscriptions = () =>
  pg
    .selectFrom('PushSubscription')
    .select(['userId', 'endpoint'])
    .where('userId', 'in', [userId, otherUserId])
    .orderBy('id')
    .execute()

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
})

afterEach(async () => {
  restoreEnv()
  await pg.deleteFrom('PushSubscription').where('userId', 'in', [userId, otherUserId]).execute()
})

afterAll(async () => {
  await pg.deleteFrom('User').where('id', 'in', [userId, otherUserId]).execute()
  await pg.destroy()
})

test('saves this browser for the viewer, once however often it is sent', async () => {
  await subscribe(userId)
  const payload = await subscribe(userId)

  expect(payload).toEqual({userId})
  expect(await readSubscriptions()).toEqual([{userId, endpoint}])
})

test('a browser follows whoever signed in to it last', async () => {
  await subscribe(userId)
  await subscribe(otherUserId)

  expect(await readSubscriptions()).toEqual([{userId: otherUserId, endpoint}])
})

test('a server without keys answers that push is not set up', async () => {
  clearVapidEnv()

  await expect(subscribe(userId)).rejects.toMatchObject({extensions: {code: 'NOT_IMPLEMENTED'}})
  expect(await readSubscriptions()).toEqual([])
})

test.each([
  ['an address that is not a push service', {endpoint: 'https://attacker.example/collect'}],
  ['a plain http address', {endpoint: endpoint.replace('https:', 'http:')}],
  ['a public key of the wrong size', {p256dh: 'BCVxsr7N'}],
  [
    'a compressed public key',
    {p256dh: Buffer.concat([Buffer.from([2]), Buffer.alloc(64)]).toString('base64url')}
  ],
  ['an authentication secret of the wrong size', {auth: 'c2hvcnQ'}]
])('refuses %s', async (_name, subscription) => {
  await expect(subscribe(userId, subscription)).rejects.toMatchObject({
    extensions: {code: 'BAD_USER_INPUT'}
  })
  expect(await readSubscriptions()).toEqual([])
})

test('keeps a person’s ten most recent browsers', async () => {
  const endpoints = Array.from({length: 12}, (_, idx) => `${endpoint}-${idx}`)
  for (const browserEndpoint of endpoints) {
    await subscribe(userId, {endpoint: browserEndpoint})
  }
  await subscribe(otherUserId)

  const savedEndpoints = (await readSubscriptions()).map((subscription) => subscription.endpoint)
  expect(savedEndpoints).toHaveLength(11)
  expect(savedEndpoints).not.toContain(endpoints[0])
  expect(savedEndpoints).not.toContain(endpoints[1])
  expect(savedEndpoints).toContain(endpoints[11])
  expect(savedEndpoints).toContain(endpoint)
})

test('removing a browser only removes the viewer’s own', async () => {
  await subscribe(userId)

  await unsubscribe(otherUserId, endpoint)
  expect(await readSubscriptions()).toEqual([{userId, endpoint}])

  await unsubscribe(userId, endpoint)
  expect(await readSubscriptions()).toEqual([])
})
