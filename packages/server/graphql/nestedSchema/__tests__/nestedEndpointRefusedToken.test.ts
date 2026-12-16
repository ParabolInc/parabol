import {parse} from 'graphql'
import type {Executor} from 'nest-graphql-endpoint'
import toNestedRequestError, {
  NestedRequestRefusedError
} from '../../../integrations/platform/toNestedRequestError'
import {requestUntrusted} from '../../../utils/fetchUntrusted'
import {nestGitHub} from '../../../utils/nestGitHub'
import nestGitLabEndpoint from '../nestGitLabEndpoint'
import nestLinearEndpoint from '../nestLinearEndpoint'

jest.mock('../../../utils/fetchUntrusted', () => ({requestUntrusted: jest.fn()}))
jest.mock('nest-graphql-endpoint', () => ({
  __esModule: true,
  default: (params: {executor: unknown}) => params
}))

type TestExecutor = Executor<{accessToken: string; baseUri: string}>

const endpointParams = {
  parentType: 'Parent',
  fieldName: 'api',
  resolveEndpointContext: () => ({accessToken: 'token', baseUri: 'https://example.com'}),
  schemaIDL: ''
}

const answer = (status: number, body: object) =>
  new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json'}})

const requestError = async (executor: TestExecutor) => {
  const result = await executor(parse('{ viewer { id } }'), {}, 8000, {
    accessToken: 'token',
    baseUri: 'https://example.com'
  })
  return toNestedRequestError(result.errors)
}

const githubExecutor = () => (nestGitHub() as unknown as {executor: TestExecutor}).executor

afterEach(() => {
  jest.restoreAllMocks()
})

test('a token GitHub no longer accepts is a refused request', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue(
    answer(401, {
      message: 'Bad credentials',
      documentation_url: 'https://docs.github.com/graphql',
      status: '401'
    })
  )
  const error = await requestError(githubExecutor())
  expect(error).toBeInstanceOf(NestedRequestRefusedError)
  expect(error?.message).toBe('Bad credentials')
})

test('a GitHub failure that is not about the token is not a refused request', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue(answer(502, {message: 'Server Error'}))
  const error = await requestError(githubExecutor())
  expect(error).not.toBeInstanceOf(NestedRequestRefusedError)
  expect(error?.message).toBe('Server Error')
})

test.each([
  ['GitLab', nestGitLabEndpoint],
  ['Linear', nestLinearEndpoint]
])('a token %s no longer accepts is a refused request', async (_service, nestEndpoint) => {
  jest.mocked(requestUntrusted).mockResolvedValue(
    answer(401, {
      error: 'invalid_token',
      error_description: 'Token was revoked. You will have to re-authorize from the user.'
    })
  )
  const {executor} = nestEndpoint(endpointParams) as unknown as {executor: TestExecutor}
  const error = await requestError(executor)
  expect(error).toBeInstanceOf(NestedRequestRefusedError)
  expect(error?.message).toContain('invalid_token')
})
