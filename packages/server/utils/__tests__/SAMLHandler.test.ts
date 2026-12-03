import type {HttpRequest, HttpResponse} from 'uWebSockets.js'
import {GraphQLError} from 'graphql'
import AuthToken from '../../database/types/AuthToken'
import {callGQL} from '../callGQL'
import encodeAuthToken from '../encodeAuthToken'
import SAMLHandler from '../SAMLHandler'

jest.mock('../callGQL', () => ({callGQL: jest.fn()}))

const signIn = async (result: Awaited<ReturnType<typeof callGQL>>) => {
  jest.mocked(callGQL).mockResolvedValue(result)
  let status = ''
  const headers: [name: string, value: string][] = []
  const res = {
    onAborted: () => res,
    onData: (handler: (chunk: ArrayBuffer, isLast: boolean) => void) => {
      handler(new ArrayBuffer(0), true)
      return res
    },
    cork: (thunk: () => unknown) => thunk(),
    writeStatus: (writtenStatus: string) => {
      status = writtenStatus
      return res
    },
    writeHeader: (name: string, value: string) => {
      headers.push([name, value])
      return res
    },
    end: () => res
  }
  const req = {getHeader: () => '', getParameter: () => 'example'}
  await SAMLHandler(res as unknown as HttpResponse, req as unknown as HttpRequest)
  const getHeaders = (name: string) =>
    headers.filter(([headerName]) => headerName === name).map(([, value]) => value)
  const locations = getHeaders('location')
  const {searchParams} = new URL(locations[0]!, 'https://parabol.example.com')
  return {
    status,
    locations,
    params: [...searchParams],
    cookieNames: getHeaders('set-cookie').map((cookie) => cookie.split('=')[0])
  }
}

const ENCODED_LOCATION = /^\/saml-redirect\?[\x21-\x7e]+$/

test.each([
  ['a pipe and spaces', 'Error signing in|Please try again'],
  ['an ampersand', 'Sales & Support'],
  ['percent signs', '100% full, see %26'],
  ['other characters a query uses', 'a+b=c?d#e'],
  ['line breaks', 'First line\r\nSecond line\nThird line'],
  ['non-ASCII text', 'Connexion refusée: 日本語 🎉']
])('an error with %s reaches the sign-in page whole', async (_kind, message) => {
  const error = new GraphQLError(message, {extensions: {code: 'BAD_USER_INPUT'}})
  const {status, locations, params} = await signIn({data: null, errors: [error]})
  expect(status).toBe('302')
  expect(locations).toEqual([expect.stringMatching(ENCODED_LOCATION)])
  expect(params).toEqual([['error', message]])
})

test.each([
  {isNewUser: true, isPatient0: true},
  {isNewUser: true, isPatient0: false},
  {isNewUser: false, isPatient0: false}
])('a sign-in passes on the user with %j', async ({isNewUser, isPatient0}) => {
  const userId = 'sso|a&b 100%'
  const authToken = encodeAuthToken(new AuthToken({sub: userId, tms: []}))
  const {status, locations, params, cookieNames} = await signIn({
    data: {loginSAML: {userId, authToken, isNewUser, user: {isPatient0}}}
  })
  expect(status).toBe('302')
  expect(locations).toEqual([expect.stringMatching(ENCODED_LOCATION)])
  expect(params).toEqual([
    ['userId', userId],
    ['isNewUser', `${isNewUser}`],
    ['isPatient0', `${isPatient0}`]
  ])
  expect(cookieNames).toEqual(['__Host-Http-authToken', 'authToken'])
})
