import AuthToken from '../../database/types/AuthToken'
import getKysely from '../../postgres/getKysely'
import {InMemoryRateLimiter} from '../../utils/rateLimiters/InMemoryRateLimiter'
import SupportThreadId from '../SupportThreadId'
import doc from './doc'
import resolveSupportRule, {type SupportRuleOptions} from './resolveSupportRule'
import {
  cleanUpSupportSeeds,
  insertSupportOrg,
  insertSupportUser,
  seedSupportThread
} from './supportSeed'

type RateLimitSeed = {orgId: string; customerId: string; superUserId: string; threadId: number}

const originalSupportChatEnabled = process.env.SUPPORT_CHAT_ENABLED

beforeAll(() => {
  process.env.SUPPORT_CHAT_ENABLED = 'true'
})

afterAll(async () => {
  if (originalSupportChatEnabled === undefined) delete process.env.SUPPORT_CHAT_ENABLED
  else process.env.SUPPORT_CHAT_ENABLED = originalSupportChatEnabled
  await cleanUpSupportSeeds()
  await getKysely().destroy()
})

const seedRateLimitThread = async (): Promise<RateLimitSeed> => {
  const [customerId, superUserId] = await Promise.all([
    insertSupportUser('Customer'),
    insertSupportUser('SuperUser')
  ])
  const orgId = await insertSupportOrg([{userId: customerId, role: 'BILLING_LEADER'}])
  const {threadId} = await seedSupportThread({orgId, customerId, staffId: superUserId})
  return {orgId, customerId, superUserId, threadId}
}

const asCustomer = (seed: RateLimitSeed) => new AuthToken({sub: seed.customerId, tms: []})
const asSuperUser = (seed: RateLimitSeed) =>
  new AuthToken({sub: seed.superUserId, tms: [], rol: 'su'})

type RateLimitRow = [
  typeName: string,
  fieldName: string,
  limit: number,
  getOptions: (seed: RateLimitSeed) => SupportRuleOptions
]

const rateLimitRows: RateLimitRow[] = [
  [
    'Mutation',
    'createSupportThread',
    5,
    (seed) => ({
      authToken: asCustomer(seed),
      args: {orgId: seed.orgId, content: doc('Rate limited start')}
    })
  ],
  [
    'Mutation',
    'addSupportMessage',
    30,
    (seed) => ({
      authToken: asCustomer(seed),
      args: {threadId: SupportThreadId.join(seed.threadId), content: doc('Rate limited reply')}
    })
  ],
  [
    'User',
    'search',
    60,
    (seed) => ({
      authToken: asSuperUser(seed),
      source: {id: seed.superUserId},
      args: {query: 'acme', first: 8, type: 'organization'}
    })
  ]
]

test.each(rateLimitRows)(
  '%s.%s allows %d calls a minute per person, then refuses',
  async (typeName, fieldName, limit, getOptions) => {
    const seed = await seedRateLimitThread()
    const rateLimiter = new InMemoryRateLimiter({scheduleGc: false})
    const results = []
    for (let count = 0; count <= limit; count++) {
      results.push(
        await resolveSupportRule(typeName, fieldName, {...getOptions(seed), rateLimiter})
      )
    }
    expect(results.slice(0, limit)).toEqual(Array(limit).fill(true))
    expect(results[limit]).toMatchObject({extensions: {code: 'TOO_MANY_REQUESTS'}})
  }
)

test('page searches are never limited and leave organization searches their own count', async () => {
  const seed = await seedRateLimitThread()
  const rateLimiter = new InMemoryRateLimiter({scheduleGc: false})
  const searchAs = (type: string, query: string) =>
    resolveSupportRule('User', 'search', {
      authToken: asSuperUser(seed),
      source: {id: seed.superUserId},
      args: {query, first: 8, type},
      rateLimiter
    })
  for (let count = 0; count < 100; count++) {
    expect(await searchAs('page', `page ${count}`)).toBe(true)
  }
  for (let count = 0; count < 60; count++) {
    expect(await searchAs('organization', `org ${count}`)).toBe(true)
  }
  expect(await searchAs('organization', 'org 60')).toMatchObject({
    extensions: {code: 'TOO_MANY_REQUESTS'}
  })
  expect(await searchAs('page', 'page 100')).toBe(true)
})
