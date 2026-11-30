import {readFileSync} from 'node:fs'
import path from 'node:path'
import {addResolversToSchema} from '@graphql-tools/schema'
import {
  buildSchema,
  execute,
  type GraphQLOutputType,
  type GraphQLResolveInfo,
  type GraphQLSchema,
  getNamedType,
  isInterfaceType,
  isObjectType,
  parse
} from 'graphql'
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

const ROOT_TYPE_NAMES = ['Mutation', 'Query', 'Subscription']

const isSupportType = (type: GraphQLOutputType) => getNamedType(type).name.startsWith('Support')

const carriesSupportType = (type: GraphQLOutputType) => {
  const namedType = getNamedType(type)
  return (
    (isObjectType(namedType) || isInterfaceType(namedType)) &&
    Object.values(namedType.getFields()).some((field) => isSupportType(field.type))
  )
}

const findSupportOperations = (schemaToScan: GraphQLSchema) =>
  Object.values(schemaToScan.getTypeMap())
    .filter((type) => isObjectType(type) || isInterfaceType(type))
    .filter(({name}) => !name.startsWith('__') && !name.startsWith('Support'))
    .flatMap((type) =>
      Object.values(type.getFields())
        .filter((field) => {
          if (ROOT_TYPE_NAMES.includes(type.name) && /support/i.test(field.name)) return true
          if (type.name === 'User' && field.name.startsWith('support')) return true
          if (isSupportType(field.type)) return !type.name.endsWith('Payload')
          return ['Mutation', 'Subscription'].includes(type.name) && carriesSupportType(field.type)
        })
        .map((field): [string, string] => [type.name, field.name])
    )

const supportOperations = findSupportOperations(typeDefs)

const getRule = (typeName: string, fieldName: string) =>
  (permissions as unknown as Record<string, Record<string, ShieldRule> | undefined>)[typeName]?.[
    fieldName
  ]

const freshContext = (authToken = new AuthToken({sub: viewerId, tms: []})) => {
  const dataLoader = getNewDataLoader('supportChatGate.test')
  dataLoaders.push(dataLoader)
  return {
    authToken,
    dataLoader,
    rateLimiter: new InMemoryRateLimiter(),
    ip: '127.0.0.1',
    _shield: {cache: {}}
  }
}

const getOperationType = (typeName: string) => {
  if (typeName === 'Mutation') return 'mutation'
  return typeName === 'Subscription' ? 'subscription' : 'query'
}

const resolveRule = (typeName: string, fieldName: string, authToken?: AuthToken) => {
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
    freshContext(authToken) as unknown as ResolveArgs[2],
    {
      fieldName,
      operation: {operation: getOperationType(typeName)}
    } as unknown as GraphQLResolveInfo,
    {hashFunction: hash} as unknown as ResolveArgs[4]
  )
}

const supportMutations = supportOperations.filter(([typeName]) => typeName === 'Mutation')

const nonActionAudiences = ['action-pat', 'action-oauth2', 'action-scim']

const impersonationTokens: [string, AuthToken][] = [
  [
    'an impersonation session',
    new AuthToken({sub: viewerId, tms: [], rol: 'impersonate', act: {sub: 'supportGateStaff'}})
  ],
  ['a token with only a role', new AuthToken({sub: viewerId, tms: [], rol: 'impersonate'})],
  [
    'a token with only an actor',
    new AuthToken({sub: viewerId, tms: [], act: {sub: 'supportGateStaff'}})
  ]
]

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

describe('finding support operations', () => {
  const sdl = `
    type Query { viewer: User supportDesk: Int }
    type Mutation { addPerson: AddPersonPayload! openSupportCase: Int plainThing: PlainPayload }
    type Subscription { supportFeed: Int }
    type User { id: ID supportThread: SupportThread }
    type Organization { lead: SupportAuthor }
    type AddPersonPayload { thread: SupportThread }
    type PlainPayload { id: ID }
    type SupportThread { author: SupportAuthor }
    type SupportAuthor { name: String }
  `

  test('finds support fields wherever they land', () => {
    const found = findSupportOperations(buildSchema(sdl)).map(
      ([typeName, fieldName]) => `${typeName}.${fieldName}`
    )
    expect(found.sort()).toEqual([
      'Mutation.addPerson',
      'Mutation.openSupportCase',
      'Organization.lead',
      'Query.supportDesk',
      'Subscription.supportFeed',
      'User.supportThread'
    ])
  })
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

describe('with SUPPORT_CHAT_ENABLED=true', () => {
  beforeEach(() => {
    process.env.SUPPORT_CHAT_ENABLED = 'true'
  })

  describe.each(nonActionAudiences)('with a token for audience %s', (aud) => {
    test.each(supportOperations)('%s.%s is refused', async (typeName, fieldName) => {
      expect(
        await resolveRule(typeName, fieldName, new AuthToken({sub: viewerId, tms: [], aud}))
      ).toMatchObject({
        message: 'This kind of access token cannot do this',
        extensions: {code: 'FORBIDDEN'}
      })
    })
  })

  describe.each(impersonationTokens)('with %s', (_name, authToken) => {
    test.each(supportMutations)('%s.%s is refused', async (typeName, fieldName) => {
      expect(await resolveRule(typeName, fieldName, authToken)).toMatchObject({
        message: 'An impersonation session cannot do this',
        extensions: {code: 'FORBIDDEN'}
      })
    })
  })
})
