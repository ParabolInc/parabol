import crypto from 'crypto'
import {gaxios} from 'google-auth-library'
import {GraphQLError, type GraphQLResolveInfo} from 'graphql'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import GoogleServerManager from '../../../../utils/GoogleServerManager'
import isExpectedError from '../../../../utils/isExpectedError'
import type {GQLContext} from '../../../graphql'
import loginWithGoogle from '../loginWithGoogle'

const tokenEndpoint = jest.fn<Promise<Response>, Parameters<typeof fetch>>()
const request = gaxios.Gaxios.prototype.request

beforeAll(() => {
  jest.spyOn(gaxios.Gaxios.prototype, 'request').mockImplementation(function (
    this: gaxios.Gaxios,
    opts
  ) {
    return request.call(this, {...opts, retry: false, fetchImplementation: tokenEndpoint})
  })
})

const userIds: string[] = []

afterAll(async () => {
  jest.restoreAllMocks()
  const pg = getKysely()
  if (userIds.length > 0) await pg.deleteFrom('User').where('id', 'in', userIds).execute()
  await pg.destroy()
})

const answerOAuth2Error = (status: number, error: string, description: string) =>
  tokenEndpoint.mockResolvedValue(
    new Response(JSON.stringify({error, error_description: description}), {
      status,
      headers: {'content-type': 'application/json'}
    })
  )

const info = {} as GraphQLResolveInfo
const resolve = loginWithGoogle
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

const login = () => {
  const context = {dataLoader: {get: jest.fn()}} as unknown as GQLContext
  const result = resolve(
    {},
    {code: '4/0made-up-code', invitationToken: '', params: ''},
    context,
    info
  )
  return {context, result}
}

test.each([
  ['invalid_grant', 'Bad Request'],
  ['access_denied', 'access_denied']
])(
  'asks the user to sign in again when Google refuses the authorization code with %s',
  async (code, description) => {
    answerOAuth2Error(400, code, description)
    const {context, result} = login()
    const error = await Promise.resolve(result).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(GraphQLError)
    expect(error).toMatchObject({
      message: 'Google did not accept this sign-in. Please sign in again',
      extensions: {code: 'UNAUTHENTICATED'}
    })
    expect(isExpectedError(error)).toBe(true)
    expect(context.authToken).toBeUndefined()
    expect(context.dataLoader.get).not.toHaveBeenCalled()
  }
)

test('a token endpoint refusing our client stays an unexpected error', async () => {
  answerOAuth2Error(401, 'invalid_client', 'Unauthorized')
  const {result} = login()
  const error = await Promise.resolve(result).catch((e: unknown) => e)
  expect(error).not.toBeInstanceOf(GraphQLError)
  expect(error).toMatchObject({message: 'Unauthorized', code: 'invalid_client'})
})

const createUser = async (isRemoved: boolean, identities: object[]) => {
  const userId = `loginWithGoogleUser|${generateUID()}`
  userIds.push(userId)
  const email = `${crypto.randomUUID()}@example.test`
  await getKysely()
    .insertInto('User')
    .values({
      id: userId,
      email,
      picture: 'https://example.com/pic.png',
      preferredName: 'Google User',
      identities: identities.map((identity) => JSON.stringify(identity)),
      isRemoved
    })
    .execute()
  return {userId, email}
}

const signInWithGoogle = async (email: string, onLoadTeamIds = async () => {}) => {
  jest.spyOn(GoogleServerManager, 'init').mockResolvedValueOnce(
    new GoogleServerManager('unused-access-token', {
      iss: 'https://accounts.google.com',
      aud: 'parabol',
      sub: generateUID(),
      iat: 0,
      exp: 0,
      email,
      email_verified: true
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
    resolve({}, {code: '4/0made-up-code', invitationToken: '', params: ''}, context, info)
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

test('a removed account is refused without adding a Google identity', async () => {
  const {userId, email} = await createUser(true, [])
  const {context, setCookie, error} = await signInWithGoogle(email)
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

test('a Google sign-in signs no one in when the account is removed while signing in', async () => {
  const {userId, email} = await createUser(false, [
    {id: generateUID(), type: 'GOOGLE', isEmailVerified: true}
  ])
  const removeUser = async () => {
    await getKysely().updateTable('User').set({isRemoved: true}).where('id', '=', userId).execute()
  }
  const {context, setCookie, error} = await signInWithGoogle(email, removeUser)
  expectAccountRemovedError(error)
  expect(context.authToken).toBeUndefined()
  expect(setCookie).not.toHaveBeenCalled()
})
