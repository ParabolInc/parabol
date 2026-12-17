jest.mock('../../../utils/getReqAuth', () => ({__esModule: true, default: () => null}))
jest.mock('../../../dataloader/getNewDataLoader', () => ({
  getNewDataLoader: () => ({
    get: (loaderName: string) => ({
      load: async () =>
        loaderName === 'sharedIntegrationProviders' ? mockLoadProviders() : mockLoadTeamIds()
    }),
    dispose: () => {}
  })
}))

import type {HttpRequest, HttpResponse} from 'uWebSockets.js'
import crypto from 'crypto'
import {createSigner, httpbis} from 'http-message-signatures'
import appOrigin from '../../../appOrigin'
import generateUID from '../../../generateUID'
import getKysely from '../../../postgres/getKysely'
import mattermostWebhookHandler from '../mattermostWebhookHandler'

const mockSharedSecret = 'mattermost-test-shared-secret'
const mockLoadTeamIds = jest.fn(async (): Promise<string[]> => [])
const mockLoadProviders = jest.fn(
  async (): Promise<Record<string, string | null>[]> => [
    {scope: 'global', orgId: null, authStrategy: 'sharedSecret', sharedSecret: mockSharedSecret}
  ]
)

const pg = getKysely()
const userIds: string[] = []

afterAll(async () => {
  if (userIds.length > 0) await pg.deleteFrom('User').where('id', 'in', userIds).execute()
  await pg.destroy()
})

const createUser = async (isRemoved: boolean) => {
  const userId = `mattermostUser|${generateUID()}`
  userIds.push(userId)
  const email = `${crypto.randomUUID()}@example.test`
  await pg
    .insertInto('User')
    .values({
      id: userId,
      email,
      picture: 'https://example.com/pic.png',
      preferredName: 'Mattermost User',
      identities: [],
      isRemoved
    })
    .execute()
  return {userId, email}
}

const requestSession = async (email: string) => {
  const body = JSON.stringify({email})
  const digest = crypto.createHash('sha256').update(body).digest('base64')
  const signedRequest = await httpbis.signMessage(
    {
      key: createSigner(mockSharedSecret, 'hmac-sha256', ''),
      fields: ['@method', '@target-uri', 'content-digest']
    },
    {
      method: 'POST',
      url: `${appOrigin}/mattermost`,
      headers: {'content-digest': `sha-256=:${digest}:`}
    }
  )
  const headers = Object.fromEntries(
    Object.entries(signedRequest.headers).map(([name, value]) => [
      name.toLowerCase(),
      String(value)
    ])
  )
  const reply = {status: '', body: ''}
  const res = {
    onAborted: () => res,
    onData: (handler: (chunk: ArrayBuffer, isLast: boolean) => void) => {
      handler(new Uint8Array(Buffer.from(body)).buffer, true)
      return res
    },
    cork: (thunk: () => unknown) => thunk(),
    writeStatus: (status: string) => {
      reply.status = status
      return res
    },
    writeHeader: () => res,
    end: (responseBody?: string) => {
      reply.body = responseBody ?? ''
      return res
    }
  }
  const req = {
    getHeader: (name: string) => headers[name] ?? '',
    getMethod: () => 'post',
    getUrl: () => '/mattermost'
  }
  await mattermostWebhookHandler(res as unknown as HttpResponse, req as unknown as HttpRequest)
  return reply
}

test('Mattermost gets a session for an active account', async () => {
  const {email} = await createUser(false)
  const reply = await requestSession(email)
  expect(reply.status).toBe('200')
  expect(JSON.parse(reply.body)).toEqual({authToken: expect.any(String)})
})

test('Mattermost gets no session for a removed account', async () => {
  const {email} = await createUser(true)
  expect(await requestSession(email)).toEqual({status: '401', body: 'Unknown user'})
})

test('Mattermost gets no session when the account is removed while signing in', async () => {
  const {userId, email} = await createUser(false)
  mockLoadTeamIds.mockImplementationOnce(async () => {
    await pg.updateTable('User').set({isRemoved: true}).where('id', '=', userId).execute()
    return []
  })
  expect(await requestSession(email)).toEqual({status: '401', body: 'Unknown user'})
})

test('Mattermost gets no session from a server an org pinned, even one signing with the shared secret', async () => {
  const {email} = await createUser(false)
  mockLoadProviders.mockImplementationOnce(async () => [
    {scope: 'org', orgId: 'org1', authStrategy: 'sharedSecret', sharedSecret: mockSharedSecret}
  ])
  expect(await requestSession(email)).toEqual({
    status: '401',
    body: 'Mattermost integration not found'
  })
})
