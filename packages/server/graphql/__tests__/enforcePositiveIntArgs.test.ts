import {addResolversToSchema} from '@graphql-tools/schema'
import {buildSchema, execute, graphql, parse} from 'graphql'
import {enforcePositiveIntArgs} from '../public/enforcePositiveIntArgs'
import PositiveInt from '../public/types/PositiveInt'

const typeDefs = buildSchema(`
  scalar PositiveInt
  type Query {
    tasks(first: PositiveInt!): [Int!]!
    events(first: PositiveInt): [Int!]!
  }
`)

const listOf = (first?: number | null) => Array.from({length: first ?? 2}, (_, i) => i)

const schema = enforcePositiveIntArgs(
  addResolversToSchema({
    schema: typeDefs,
    resolvers: {
      PositiveInt,
      Query: {
        tasks: (_source: unknown, {first}: {first: number}) => listOf(first),
        events: (_source: unknown, {first}: {first?: number | null}) => listOf(first)
      }
    }
  })
)

const errorCodes = (errors: readonly {extensions: {code?: unknown}; originalError?: unknown}[]) =>
  errors.map((error) => {
    const {originalError} = error as {originalError?: {extensions?: {code?: unknown}}}
    return originalError?.extensions?.code ?? error.extensions.code
  })

test('a validated operation rejects a negative or zero PositiveInt as bad input', async () => {
  for (const first of [-10, 0, 1.5]) {
    const res = await graphql({
      schema,
      source: 'query Tasks($first: PositiveInt!) { tasks(first: $first) }',
      variableValues: {first},
      contextValue: {}
    })
    expect(res.data).toBeUndefined()
    expect(errorCodes(res.errors!)).toEqual(['BAD_USER_INPUT'])
  }
  const literal = await graphql({schema, source: '{ tasks(first: 0) }', contextValue: {}})
  expect(literal.errors?.[0]?.message).toMatch('PositiveInt must be a whole number from 1')
})

test('an unvalidated persisted operation that declares Int is still rejected before the resolver', async () => {
  const res = await execute({
    schema,
    document: parse('query Tasks($first: Int!) { tasks(first: $first) }'),
    variableValues: {first: -10},
    contextValue: {}
  })
  expect(res.data).toBeNull()
  expect(res.errors?.map(({message, extensions}) => [message, extensions.code])).toEqual([
    ['first must be a whole number from 1 to 2147483647', 'BAD_USER_INPUT']
  ])
})

test('a positive or omitted value passes through', async () => {
  const res = await graphql({
    schema,
    source: 'query Tasks($first: PositiveInt!) { some: tasks(first: $first) events }',
    variableValues: {first: 3},
    contextValue: {}
  })
  expect(res).toEqual({data: {some: [0, 1, 2], events: [0, 1]}})
})
