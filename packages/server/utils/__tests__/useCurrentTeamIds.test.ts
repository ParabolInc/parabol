import {createSchema, createYoga} from 'graphql-yoga'
import {getActiveTeamIds} from '../getActiveTeamIds'
import {useCurrentTeamIds} from '../useCurrentTeamIds'

jest.mock('../getActiveTeamIds', () => ({getActiveTeamIds: jest.fn(async () => ['team1'])}))

type TestAuthToken = Record<string, unknown> | null

const yoga = createYoga({
  schema: createSchema<{authToken: TestAuthToken}>({
    typeDefs: 'type Query { authToken: String }',
    resolvers: {
      Query: {authToken: (_source, _args, {authToken}) => JSON.stringify(authToken)}
    }
  }),
  plugins: [useCurrentTeamIds()]
})

const readAuthTokenOverHTTP = async (authToken: TestAuthToken) => {
  const response = await yoga.fetch(
    'http://localhost/graphql',
    {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({query: '{ authToken }'})
    },
    {authToken}
  )
  const {data} = await response.json()
  return JSON.parse(data.authToken)
}

const sessionToken = {
  sub: 'user1',
  aud: 'action',
  tms: ['team1', 'team2'],
  iat: 1_000_000,
  exp: 1_007_200,
  jti: 'session1',
  rol: 'impersonate',
  act: {sub: 'staff1'}
}

test('an HTTP request takes the teams of its session from the database and keeps every other claim', async () => {
  expect(await readAuthTokenOverHTTP(sessionToken)).toEqual({...sessionToken, tms: ['team1']})
  expect(getActiveTeamIds).toHaveBeenCalledWith('user1')
})

test.each([
  ['a personal access token', {...sessionToken, aud: 'action-pat'}],
  ['an OAuth access token', {...sessionToken, aud: 'action-oauth2'}],
  ['no token', null]
])('%s keeps the teams it was granted', async (_name, authToken) => {
  expect(await readAuthTokenOverHTTP(authToken)).toEqual(authToken)
  expect(getActiveTeamIds).not.toHaveBeenCalled()
})

test('an operation that did not come over HTTP keeps its token', async () => {
  const context = await yoga.getEnveloped({authToken: sessionToken}).contextFactory()
  expect(context.authToken).toEqual(sessionToken)
  expect(getActiveTeamIds).not.toHaveBeenCalled()
})
