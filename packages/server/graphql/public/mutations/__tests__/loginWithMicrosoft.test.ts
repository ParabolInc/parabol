jest.mock('@whatwg-node/fetch', () => ({
  ...jest.requireActual<typeof import('@whatwg-node/fetch')>('@whatwg-node/fetch'),
  fetch: jest.fn()
}))
jest.mock('../../../../utils/logError', () => ({__esModule: true, default: jest.fn()}))

import {fetch, Response} from '@whatwg-node/fetch'
import {GraphQLError, type GraphQLResolveInfo} from 'graphql'
import isExpectedError from '../../../../utils/isExpectedError'
import logError from '../../../../utils/logError'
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

const login = () => {
  const context = {dataLoader: {get: jest.fn()}} as unknown as GQLContext
  const result = resolve({}, {code: 'made-up-code', invitationToken: '', params: ''}, context, info)
  return {context, result}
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
