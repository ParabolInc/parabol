import {readFileSync} from 'node:fs'
import path from 'node:path'
import {addResolversToSchema} from '@graphql-tools/schema'
import {buildSchema, execute, type GraphQLResolveInfo, type GraphQLSchema, parse} from 'graphql'
import hash from 'object-hash'
import AuthToken from '../database/types/AuthToken'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import composeResolvers, {type ShieldRule} from '../graphql/composeResolvers'
import permissions from '../graphql/public/permissions'
import getKysely from '../postgres/getKysely'
import SupportMessageId from '../support/SupportMessageId'
import SupportThreadId from '../support/SupportThreadId'
import {InMemoryRateLimiter} from '../utils/rateLimiters/InMemoryRateLimiter'

type ResolveArgs = Parameters<ShieldRule['resolve']>

const viewerId = 'supportGateViewer'
const dataLoaders: ReturnType<typeof getNewDataLoader>[] = []

const typeDefs: GraphQLSchema = buildSchema(
  readFileSync(path.join(__dirname, '../graphql/public/schema.graphql'), 'utf8')
)
const schema = addResolversToSchema({
  schema: typeDefs,
  resolvers: composeResolvers({Query: {viewer: () => ({id: viewerId})}}, permissions, typeDefs),
  inheritResolversFromInterfaces: true
})

const getFieldNames = (typeName: string) => {
  const type = typeDefs.getType(typeName)
  return type && 'getFields' in type ? Object.keys(type.getFields()) : []
}

const supportOperations: [string, string][] = [
  ...getFieldNames('Mutation')
    .filter((fieldName) => /Support/.test(fieldName))
    .map((fieldName): [string, string] => ['Mutation', fieldName]),
  ...getFieldNames('User')
    .filter((fieldName) => fieldName.startsWith('support'))
    .map((fieldName): [string, string] => ['User', fieldName])
]

const getRule = (typeName: string, fieldName: string) =>
  (permissions as unknown as Record<string, Record<string, ShieldRule> | undefined>)[typeName]?.[
    fieldName
  ]

const freshContext = () => {
  const dataLoader = getNewDataLoader('supportChatGate.test')
  dataLoaders.push(dataLoader)
  return {
    authToken: new AuthToken({sub: viewerId, tms: []}),
    dataLoader,
    rateLimiter: new InMemoryRateLimiter(),
    ip: '127.0.0.1',
    _shield: {cache: {}}
  }
}

const resolveRule = (typeName: string, fieldName: string) => {
  const rule = getRule(typeName, fieldName)
  if (!rule) throw new Error(`${typeName}.${fieldName} has no rule`)
  return rule.resolve(
    typeName === 'User' ? {id: viewerId} : {},
    {
      orgId: 'supportGateOrg',
      id: SupportThreadId.join(1),
      threadId: SupportThreadId.join(1),
      messageId: SupportMessageId.join(1),
      userId: 'supportGateOther',
      content: '{}',
      status: 'resolved'
    },
    freshContext() as unknown as ResolveArgs[2],
    {
      fieldName,
      operation: {operation: typeName === 'Mutation' ? 'mutation' : 'query'}
    } as unknown as GraphQLResolveInfo,
    {hashFunction: hash} as unknown as ResolveArgs[4]
  )
}

const VIEWER_WITH_SUPPORT = `query { viewer { id supportThreads { id } supportThread(id: "${SupportThreadId.join(1)}") { id } } }`

const originalValue = process.env.SUPPORT_CHAT_ENABLED

afterEach(() => {
  dataLoaders.splice(0).forEach((dataLoader) => {
    dataLoader.dispose()
  })
})

afterAll(async () => {
  if (originalValue === undefined) delete process.env.SUPPORT_CHAT_ENABLED
  else process.env.SUPPORT_CHAT_ENABLED = originalValue
  await getKysely().destroy()
})

test('every support field and mutation has its own rule', () => {
  expect(supportOperations).toEqual(
    expect.arrayContaining([
      ['User', 'supportThread'],
      ['User', 'supportThreads']
    ])
  )
  supportOperations.forEach(([typeName, fieldName]) =>
    expect(getRule(typeName, fieldName)).toBeDefined()
  )
})

describe.each([undefined, 'false', 'TRUE'])('with SUPPORT_CHAT_ENABLED=%s', (value) => {
  beforeEach(() => {
    if (value === undefined) delete process.env.SUPPORT_CHAT_ENABLED
    else process.env.SUPPORT_CHAT_ENABLED = value
  })

  test.each(supportOperations)('%s.%s is refused as not enabled', async (typeName, fieldName) => {
    expect(await resolveRule(typeName, fieldName)).toMatchObject({
      extensions: {code: 'NOT_IMPLEMENTED'}
    })
  })

  test('a viewer query that selects support threads still answers', async () => {
    const result = await execute({
      schema,
      document: parse(VIEWER_WITH_SUPPORT),
      contextValue: freshContext()
    })
    expect(result).toEqual({
      data: {viewer: {id: viewerId, supportThreads: [], supportThread: null}}
    })
  })
})
