jest.mock('@whatwg-node/fetch', () => ({
  ...jest.requireActual<typeof import('@whatwg-node/fetch')>('@whatwg-node/fetch'),
  fetch: jest.fn()
}))
jest.mock('../../../../utils/logError', () => ({__esModule: true, default: jest.fn()}))

import {fetch, Response} from '@whatwg-node/fetch'
import crypto from 'crypto'
import {GraphQLError, type GraphQLResolveInfo} from 'graphql'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import isExpectedError from '../../../../utils/isExpectedError'
import logError from '../../../../utils/logError'
import MicrosoftServerManager from '../../../../utils/MicrosoftServerManager'
import type {GQLContext} from '../../../graphql'
import loginWithMicrosoft from '../loginWithMicrosoft'

const tokenEndpoint = jest.mocked(fetch)

const answerOAuth2Error = (status: number, error: string, description: string) =>
  tokenEndpoint.mockResolvedValue(
    new Response(JSON.stringify({error, error_description: description}), {
      status,
      headers: {'content-type': 'application/json'}
    })
  )

const info = {} as GraphQLResolveInfo
const resolve = loginWithMicrosoft
if (typeof resolve !== 'function') throw new Error('resolver must be a function')
const userIds: string[] = []

afterAll(async () => {
  jest.restoreAllMocks()
  const pg = getKysely()
  if (userIds.length > 0) await pg.deleteFrom('User').where('id', 'in', userIds).execute()
  await pg.destroy()
})

const login = () => {
  const context = {dataLoader: {get: jest.fn()}} as unknown as GQLContext
  const result = resolve({}, {code: 'made-up-code', invitationToken: '', params: ''}, context, info)
  return {context, result}
}

const createUser = async (isRemoved: boolean, identities: object[]) => {
  const userId = `loginWithMicrosoftUser|${generateUID()}`
  userIds.push(userId)
  const email = `${crypto.randomUUID()}@example.test`
  await getKysely()
    .insertInto('User')
    .values({
      id: userId,
      email,
      picture: 'https://example.com/pic.png',
      preferredName: 'Microsoft User',
      identities: identities.map((identity) => JSON.stringify(identity)),
      isRemoved
    })
    .execute()
  return {userId, email}
}

const signInWithMicrosoft = async (email: string, onLoadTeamIds = async () => {}) => {
  jest.spyOn(MicrosoftServerManager, 'init').mockResolvedValueOnce(
    new MicrosoftServerManager('unused-access-token', {
      aud: 'parabol',
      iss: 'https://login.microsoftonline.com',
      iat: 0,
      nbf: 0,
      exp: 0,
      email,
      name: 'Microsoft User',
      oid: generateUID(),
      preferred_username: email,
      rh: '',
      sub: generateUID(),
      tid: generateUID(),
      uti: '',
      ver: '2.0'
    })
  )
  const setCookie = jest.fn()
  const context = {
    request: {cookieStore: {set: setCookie}},
    dataLoader: {
      get: (loaderName: string) => ({
        load: async () => {
          if (loaderName !== 'teamIdsByUserId') return null
          await onLoadTeamIds()
          return []
        }
      })
    }
  } as unknown as GQLContext
  const error = await Promise.resolve(
    resolve({}, {code: 'made-up-code', invitationToken: '', params: ''}, context, info)
  ).catch((e: unknown) => e)
  return {context, setCookie, error}
}

const expectAccountRemovedError = (error: unknown) => {
  expect(error).toBeInstanceOf(GraphQLError)
  expect(error).toMatchObject({
    message: 'This account has been removed',
    extensions: {code: 'FORBIDDEN'}
  })
}

test.each([
  ['invalid_grant', 'AADSTS54005: OAuth2 Authorization code was already redeemed'],
  ['access_denied', 'access_denied']
])(
  'asks the user to sign in again when Microsoft refuses the authorization code with %s',
  async (code, description) => {
    answerOAuth2Error(400, code, description)
    const {context, result} = login()
    const error = await Promise.resolve(result).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(GraphQLError)
    expect(error).toMatchObject({
      message: 'Microsoft did not accept this sign-in. Please sign in again',
      extensions: {code: 'UNAUTHENTICATED'}
    })
    expect(isExpectedError(error)).toBe(true)
    expect(logError).not.toHaveBeenCalled()
    expect(context.authToken).toBeUndefined()
    expect(context.dataLoader.get).not.toHaveBeenCalled()
  }
)

test('a token endpoint refusing our client stays an unexpected error', async () => {
  answerOAuth2Error(401, 'invalid_client', 'AADSTS7000215: Invalid client secret provided')
  const {result} = login()
  const error = await Promise.resolve(result).catch((e: unknown) => e)
  expect(error).not.toBeInstanceOf(GraphQLError)
  expect(error).toMatchObject({
    message: 'AADSTS7000215: Invalid client secret provided',
    code: 'invalid_client'
  })
})

test('a removed account is refused without adding a Microsoft identity', async () => {
  const {userId, email} = await createUser(true, [])
  const {context, setCookie, error} = await signInWithMicrosoft(email)
  expectAccountRemovedError(error)
  expect(context.authToken).toBeUndefined()
  expect(setCookie).not.toHaveBeenCalled()
  const {identities} = await getKysely()
    .selectFrom('User')
    .select('identities')
    .where('id', '=', userId)
    .executeTakeFirstOrThrow()
  expect(identities).toEqual([])
})

test('a Microsoft sign-in signs no one in when the account is removed while signing in', async () => {
  const {userId, email} = await createUser(false, [
    {id: generateUID(), type: 'MICROSOFT', isEmailVerified: true, tid: generateUID()}
  ])
  const removeUser = async () => {
    await getKysely().updateTable('User').set({isRemoved: true}).where('id', '=', userId).execute()
  }
  const {context, setCookie, error} = await signInWithMicrosoft(email, removeUser)
  expectAccountRemovedError(error)
  expect(context.authToken).toBeUndefined()
  expect(setCookie).not.toHaveBeenCalled()
})
