import {addResolversToSchema} from '@graphql-tools/schema'
import {buildSchema, graphql} from 'graphql'
import {rejectNegativeFirst} from '../public/rejectNegativeFirst'

const typeDefs = buildSchema(`
  type Query {
    tasks(first: Int!): [Int!]!
    events(first: Int): [Int!]!
    _xGitHubQuery: _xGitHubQuery
  }
  type _xGitHubQuery {
    issues(first: Int!): [Int!]!
  }
`)

const listOf = (first?: number | null) => Array.from({length: first ?? 2}, (_, i) => i)

const schema = rejectNegativeFirst(
  addResolversToSchema({
    schema: typeDefs,
    resolvers: {
      Query: {
        tasks: (_source: unknown, {first}: {first: number}) => listOf(first),
        events: (_source: unknown, {first}: {first?: number | null}) => listOf(first),
        _xGitHubQuery: () => ({})
      },
      _xGitHubQuery: {issues: () => [7]}
    }
  }),
  ['_xGitHub']
)

const run = (source: string) => graphql({schema, source, contextValue: {}})

test('a negative first is bad input and never reaches the resolver', async () => {
  const res = await run('{ tasks(first: -10) }')
  expect(res.data).toBeNull()
  expect(res.errors?.map(({message, extensions}) => [message, extensions.code])).toEqual([
    ['first must not be negative', 'BAD_USER_INPUT']
  ])
})

test('zero, positive and omitted first pass through', async () => {
  const res = await run('{ none: tasks(first: 0) some: tasks(first: 3) events }')
  expect(res).toEqual({data: {none: [], some: [0, 1, 2], events: [0, 1]}})
})

test('nested endpoint types are left to their own API', async () => {
  const res = await run('{ _xGitHubQuery { issues(first: -1) } }')
  expect(res).toEqual({data: {_xGitHubQuery: {issues: [7]}}})
})
