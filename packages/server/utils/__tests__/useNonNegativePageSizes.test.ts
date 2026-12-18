import {createSchema, createYoga} from 'graphql-yoga'
import {useNonNegativePageSizes} from '../useNonNegativePageSizes'

const readItems = jest.fn((_source: unknown, {first}: {first: number}) =>
  Array.from({length: Math.max(first, 0)}, (_, idx) => idx)
)

const yoga = createYoga({
  schema: createSchema({
    typeDefs: 'type Query { items(first: Int!): [Int!]! }',
    resolvers: {Query: {items: readItems}}
  }),
  plugins: [useNonNegativePageSizes()]
})

const query = async (body: {query: string; variables?: Record<string, unknown>}) => {
  const response = await yoga.fetch('http://localhost/graphql', {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify(body)
  })
  return response.json()
}

beforeEach(() => {
  readItems.mockClear()
})

test.each([
  [
    'a variable',
    {query: 'query Items($first: Int!) { items(first: $first) }', variables: {first: -5}}
  ],
  ['a literal', {query: '{ items(first: -2) }'}],
  ['a default', {query: 'query Items($first: Int = -2) { items(first: $first) }'}],
  [
    'a fragment',
    {
      query:
        'query Items($first: Int!) { ...Items } fragment Items on Query { items(first: $first) }',
      variables: {first: -5}
    }
  ]
])(
  'a negative page size from %s is refused as bad input before any resolver runs',
  async (_from, body) => {
    const {data, errors} = await query(body)
    expect(data).toBeUndefined()
    expect(errors).toEqual([
      expect.objectContaining({
        message: 'first and last must not be negative',
        extensions: expect.objectContaining({code: 'BAD_USER_INPUT'})
      })
    ])
    expect(readItems).not.toHaveBeenCalled()
  }
)

test('a page size of zero or more is read as asked', async () => {
  const variables = {first: 3}
  const query3 = {query: 'query Items($first: Int!) { items(first: $first) }', variables}
  expect(await query(query3)).toEqual({data: {items: [0, 1, 2]}})
  expect(await query({query: '{ items(first: 0) }'})).toEqual({data: {items: []}})
})

test('over a socket, a negative page size is answered as an error instead of rejecting, which would close the socket', async () => {
  const {schema, parse, execute, contextFactory} = yoga.getEnveloped({})
  const result = await execute({
    schema,
    document: parse('query Items($first: Int!) { items(first: $first) }'),
    variableValues: {first: -5},
    contextValue: await contextFactory()
  })
  expect(result).toEqual({
    errors: [
      expect.objectContaining({
        message: 'first and last must not be negative',
        extensions: expect.objectContaining({code: 'BAD_USER_INPUT'})
      })
    ]
  })
  expect(readItems).not.toHaveBeenCalled()
})
