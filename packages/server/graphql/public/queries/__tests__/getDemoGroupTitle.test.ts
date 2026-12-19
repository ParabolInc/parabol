import {readFileSync} from 'node:fs'
import path from 'node:path'
import {addResolversToSchema} from '@graphql-tools/schema'
import {buildASTSchema, execute, type GraphQLResolveInfo, Kind, parse} from 'graphql'
import {InMemoryRateLimiter} from '../../../../utils/rateLimiters/InMemoryRateLimiter'
import composeResolvers from '../../../composeResolvers'
import type {GQLContext} from '../../../graphql'
import permissions from '../../permissions'
import getDemoGroupTitle from '../getDemoGroupTitle'

const mockGenerateGroupTitle = jest.fn(async () => null)

jest.mock('../../../../utils/OpenAIServerManager', () => ({
  __esModule: true,
  default: class {
    generateGroupTitle = mockGenerateGroupTitle
  }
}))

const resolve = getDemoGroupTitle
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

const toContent = (text: string) =>
  JSON.stringify({type: 'doc', content: [{type: 'paragraph', content: [{type: 'text', text}]}]})

test('a demo group gets a title from its reflections when the AI returns none', async () => {
  const res = await resolve(
    {},
    {reflectionsContent: [toContent('Standups drag on forever'), toContent('Too many meetings')]},
    {} as GQLContext,
    {} as GraphQLResolveInfo
  )
  expect(res).toEqual({title: 'Standups drag forever'})
})

const parseTypeDefs = (name: string) =>
  parse(readFileSync(path.join(__dirname, `../../typeDefs/${name}.graphql`), 'utf8')).definitions
const demoGroupTitleSchema = buildASTSchema({
  kind: Kind.DOCUMENT,
  definitions: [
    ...parseTypeDefs('Query')
      .filter((definition) => definition.kind === Kind.OBJECT_TYPE_DEFINITION)
      .map((queryType) => ({
        ...queryType,
        fields: queryType.fields?.filter((field) => field.name.value === 'getDemoGroupTitle')
      })),
    ...['GetDemoGroupTitlePayload', 'ScopeDirective', 'OAuthScopeEnum'].flatMap(parseTypeDefs)
  ]
})
const schemaWithRules = addResolversToSchema({
  schema: demoGroupTitleSchema,
  resolvers: composeResolvers({Query: {getDemoGroupTitle}}, permissions, demoGroupTitleSchema),
  resolverValidationOptions: {requireResolversToMatchSchema: 'ignore'}
})

test('one request that aliases getDemoGroupTitle 16 times is rate limited on the 16th', async () => {
  mockGenerateGroupTitle.mockClear()
  const aliasNames = Array.from({length: 16}, (_, idx) => `title${idx + 1}`)
  const aliasedRequest = parse(
    `query ManyDemoGroupTitles { ${aliasNames
      .map(
        (aliasName) =>
          `${aliasName}: getDemoGroupTitle(reflectionsContent: ["Too many meetings"]) { title }`
      )
      .join(' ')} }`
  )
  const res = await execute({
    schema: schemaWithRules,
    document: aliasedRequest,
    contextValue: {
      ip: '127.0.0.1',
      rateLimiter: new InMemoryRateLimiter({scheduleGc: false}),
      dataLoader: {}
    }
  })
  expect(mockGenerateGroupTitle).toHaveBeenCalledTimes(15)
  expect(res.errors).toHaveLength(1)
  expect(res.errors?.[0]?.path).toEqual(['title16'])
  expect(res.errors?.[0]?.extensions?.code).toBe('TOO_MANY_REQUESTS')
})
