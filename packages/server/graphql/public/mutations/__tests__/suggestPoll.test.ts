import {readFileSync} from 'node:fs'
import path from 'node:path'
import {addResolversToSchema} from '@graphql-tools/schema'
import {buildASTSchema, execute, type GraphQLResolveInfo, Kind, parse} from 'graphql'
import publish from '../../../../utils/publish'
import {InMemoryRateLimiter} from '../../../../utils/rateLimiters/InMemoryRateLimiter'
import composeResolvers from '../../../composeResolvers'
import type {GQLContext} from '../../../graphql'
import permissions from '../../permissions'
import suggestPoll from '../suggestPoll'

const mockSuggestPoll = jest.fn()

jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../../../utils/OpenAIServerManager', () => ({
  __esModule: true,
  default: class {
    suggestPoll = mockSuggestPoll
  }
}))

const buildComment = (id: string, plaintextContent: string, isActive = true) => ({
  id,
  plaintextContent,
  isActive,
  createdBy: 'author1',
  createdAt: new Date(Date.parse('2026-12-18T00:00:00Z') + Number(id.slice(1)) * 1000)
})

const buildContext = ({
  useAI = true,
  comments = [buildComment('c1', 'We ship on Friday'), buildComment('c2', 'Too risky')],
  endedAt = null as Date | null,
  authToken = {sub: 'viewer1'} as Record<string, unknown>
} = {}) => {
  const discussion = {
    id: 'discussion1',
    meetingId: 'meeting1',
    teamId: 'team1',
    discussionTopicType: 'reflectionGroup',
    discussionTopicId: 'group1'
  }
  const loaders: Record<string, unknown> = {
    discussions: {load: async () => discussion, loadNonNull: async () => discussion},
    meetingMembers: {load: async () => ({id: 'member1'})},
    newMeetings: {loadNonNull: async () => ({id: 'meeting1', endedAt})},
    teams: {loadNonNull: async () => ({id: 'team1', orgId: 'org1', qualAIMeetingsCount: 99})},
    organizations: {loadNonNull: async () => ({id: 'org1', useAI, tier: 'starter'})},
    retroReflectionGroups: {load: async () => ({id: 'group1', title: 'Release cadence'})},
    commentsByDiscussionId: {load: async () => comments}
  }
  return {
    authToken,
    ip: '127.0.0.1',
    rateLimiter: new InMemoryRateLimiter({scheduleGc: false}),
    socketId: 'socket1',
    dataLoader: {get: (name: string) => loaders[name], share: () => 'op'}
  } as unknown as GQLContext
}

const info = {} as GraphQLResolveInfo
const resolve = suggestPoll
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

const originalOpenAIKey = process.env.OPEN_AI_API_KEY

describe('suggestPoll', () => {
  beforeEach(() => {
    process.env.OPEN_AI_API_KEY = 'sk-test-not-a-real-key'
  })
  afterAll(() => {
    process.env.OPEN_AI_API_KEY = originalOpenAIKey
  })

  it('returns the trimmed suggestion without publishing', async () => {
    mockSuggestPoll.mockResolvedValueOnce({
      title: '  Should we ship on Friday?  ',
      options: [' Yes ', 'No  ', '']
    })
    const res = await resolve({}, {discussionId: 'discussion1'}, buildContext(), info)
    expect(res).toEqual({title: 'Should we ship on Friday?', options: ['Yes', 'No']})
    expect(mockSuggestPoll).toHaveBeenCalledWith('Release cadence', [
      'We ship on Friday',
      'Too risky'
    ])
    expect(publish).not.toHaveBeenCalled()
  })

  it('drops duplicate choices, clamps long text and keeps at most 4 choices', async () => {
    mockSuggestPoll.mockResolvedValueOnce({
      title: 'Q'.repeat(150),
      options: ['Yes', 'yes', 'YES ', 'A'.repeat(120), 'Maybe', 'Later', 'Never']
    })
    const res = await resolve({}, {discussionId: 'discussion1'}, buildContext(), info)
    expect(res).toEqual({
      title: 'Q'.repeat(100),
      options: ['Yes', 'A'.repeat(80), 'Maybe', 'Later']
    })
  })

  it('sends only live comments, newest first up to the character cap', async () => {
    mockSuggestPoll.mockResolvedValueOnce({title: 'Ship it?', options: ['Yes', 'No']})
    const comments = [
      buildComment('c1', 'old '.repeat(500)),
      buildComment('c2', 'deleted text', false),
      buildComment('c3', 'm'.repeat(3000)),
      buildComment('c4', 'newest')
    ]
    await resolve({}, {discussionId: 'discussion1'}, buildContext({comments}), info)
    const [, sentComments] = mockSuggestPoll.mock.calls[0]
    expect(sentComments).not.toContain('deleted text')
    expect(sentComments[sentComments.length - 1]).toBe('newest')
    expect(sentComments[1]).toBe('m'.repeat(3000))
    expect(sentComments.join('').length).toBe(4000)
  })

  it('a choice list that dedupes to fewer than 2 is INTERNAL_SERVER_ERROR', async () => {
    mockSuggestPoll.mockResolvedValueOnce({title: 'Ship it?', options: ['Yes', ' yes', '  ']})
    await expect(
      resolve({}, {discussionId: 'discussion1'}, buildContext(), info)
    ).rejects.toMatchObject({extensions: {code: 'INTERNAL_SERVER_ERROR'}})
  })

  it('an org with useAI false is FORBIDDEN, and the error says AI is off for the organization', async () => {
    const res = resolve({}, {discussionId: 'discussion1'}, buildContext({useAI: false}), info)
    await expect(res).rejects.toMatchObject({
      message: expect.stringMatching(/AI.*off.*organization/i),
      extensions: {code: 'FORBIDDEN'}
    })
    expect(mockSuggestPoll).not.toHaveBeenCalled()
  })

  it('no OPEN_AI_API_KEY is FORBIDDEN', async () => {
    delete process.env.OPEN_AI_API_KEY
    await expect(
      resolve({}, {discussionId: 'discussion1'}, buildContext(), info)
    ).rejects.toMatchObject({
      message: 'AI is turned off for this Parabol instance',
      extensions: {code: 'FORBIDDEN'}
    })
    expect(mockSuggestPoll).not.toHaveBeenCalled()
  })

  it('a null model answer is INTERNAL_SERVER_ERROR', async () => {
    mockSuggestPoll.mockResolvedValueOnce(null)
    await expect(
      resolve({}, {discussionId: 'discussion1'}, buildContext(), info)
    ).rejects.toMatchObject({extensions: {code: 'INTERNAL_SERVER_ERROR'}})
  })

  it('an ended meeting is CONFLICT', async () => {
    await expect(
      resolve({}, {discussionId: 'discussion1'}, buildContext({endedAt: new Date()}), info)
    ).rejects.toMatchObject({extensions: {code: 'CONFLICT'}})
    expect(mockSuggestPoll).not.toHaveBeenCalled()
  })
})

const parseTypeDefs = (name: string) =>
  parse(readFileSync(path.join(__dirname, `../../typeDefs/${name}.graphql`), 'utf8')).definitions
const suggestPollSchema = buildASTSchema({
  kind: Kind.DOCUMENT,
  definitions: [
    ...parse('type Query { ok: Boolean }').definitions,
    ...parseTypeDefs('Mutation')
      .filter((definition) => definition.kind === Kind.OBJECT_TYPE_DEFINITION)
      .map((mutationType) => ({
        ...mutationType,
        fields: mutationType.fields?.filter((field) => field.name.value === 'suggestPoll')
      })),
    ...['SuggestPollPayload', 'ScopeDirective', 'OAuthScopeEnum'].flatMap(parseTypeDefs)
  ]
})
const schemaWithRules = addResolversToSchema({
  schema: suggestPollSchema,
  resolvers: composeResolvers({Mutation: {suggestPoll}}, permissions, suggestPollSchema),
  resolverValidationOptions: {requireResolversToMatchSchema: 'ignore'}
})
const SUGGEST_POLL = parse(
  'mutation SuggestPoll { suggestPoll(discussionId: "discussion1") { title options } }'
)

describe('suggestPoll permissions', () => {
  beforeEach(() => {
    process.env.OPEN_AI_API_KEY = 'sk-test-not-a-real-key'
  })

  it('an access token without comments:read is FORBIDDEN', async () => {
    const authToken = {sub: 'viewer1', aud: 'mcp', scope: ['comments:write']}
    const res = await execute({
      schema: schemaWithRules,
      document: SUGGEST_POLL,
      contextValue: buildContext({authToken})
    })
    expect(res.errors?.[0]?.message).toMatch(/comments:read/)
    expect(res.errors?.[0]?.extensions?.code).toBe('FORBIDDEN')
    expect(mockSuggestPoll).not.toHaveBeenCalled()
  })

  it('an access token with comments:read gets the suggestion', async () => {
    mockSuggestPoll.mockResolvedValueOnce({title: 'Ship it?', options: ['Yes', 'No']})
    const authToken = {sub: 'viewer1', aud: 'mcp', scope: ['comments:read', 'comments:write']}
    const res = await execute({
      schema: schemaWithRules,
      document: SUGGEST_POLL,
      contextValue: buildContext({authToken})
    })
    expect(res.errors).toBeUndefined()
    expect(res.data).toEqual({suggestPoll: {title: 'Ship it?', options: ['Yes', 'No']}})
  })

  it('one request that aliases suggestPoll 11 times is rate limited on the 11th', async () => {
    mockSuggestPoll.mockResolvedValue({title: 'Ship it?', options: ['Yes', 'No']})
    const aliasNames = Array.from({length: 11}, (_, idx) => `suggestion${idx + 1}`)
    const aliasedRequest = parse(
      `mutation SuggestManyPolls { ${aliasNames
        .map((aliasName) => `${aliasName}: suggestPoll(discussionId: "discussion1") { title }`)
        .join(' ')} }`
    )
    const res = await execute({
      schema: schemaWithRules,
      document: aliasedRequest,
      contextValue: buildContext({authToken: {sub: 'viewer1', aud: 'action'}})
    })
    expect(mockSuggestPoll).toHaveBeenCalledTimes(10)
    expect(res.errors).toHaveLength(1)
    expect(res.errors?.[0]?.path).toEqual(['suggestion11'])
    expect(res.errors?.[0]?.extensions?.code).toBe('TOO_MANY_REQUESTS')
  })
})
