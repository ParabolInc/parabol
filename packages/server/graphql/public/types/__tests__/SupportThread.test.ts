import type {GraphQLResolveInfo} from 'graphql'
import hash from 'object-hash'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import type {SupportMessage, SupportThread as SupportThreadDB} from '../../../../postgres/types'
import doc from '../../../../support/__tests__/doc'
import insertSupportMessage from '../../../../support/insertSupportMessage'
import parseSupportMessageContent from '../../../../support/parseSupportMessageContent'
import type {ShieldRule} from '../../../composeResolvers'
import type {GQLContext} from '../../../graphql'
import permissions from '../../permissions'
import type {ResolverFn} from '../../resolverTypes'
import SupportThread from '../SupportThread'

const pg = getKysely()
const info = {} as GraphQLResolveInfo

const resolveMessages = SupportThread.messages as ResolverFn<
  SupportMessage[],
  SupportThreadDB,
  Pick<GQLContext, 'authToken' | 'dataLoader'>,
  {}
>

const resolveLastMessage = SupportThread.lastMessage as ResolverFn<
  SupportMessage | null,
  SupportThreadDB,
  Pick<GQLContext, 'authToken' | 'dataLoader'>,
  {}
>

type ResolveArgs = Parameters<ShieldRule['resolve']>

const supportThreadRules = permissions.SupportThread
const supportThreadRule =
  supportThreadRules && '*' in supportThreadRules ? supportThreadRules['*'] : undefined
const originalSupportChatEnabled = process.env.SUPPORT_CHAT_ENABLED

let orgId: string
let customerId: string
let staffId: string
let threadId: number

const insertUser = async (label: string) => {
  const id = `supportThread${label}|${generateUID()}`
  await pg
    .insertInto('User')
    .values({
      id,
      email: `${id}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: id
    })
    .execute()
  return id
}

const send = (authorId: string, text: string, {isStaffAuthor = false, isInternal = false} = {}) =>
  pg.transaction().execute((trx) =>
    insertSupportMessage(trx, {
      threadId,
      authorId,
      isStaffAuthor,
      isInternal,
      ...parseSupportMessageContent(doc(text), [])
    })
  )

beforeAll(async () => {
  orgId = `supportThreadOrg|${generateUID()}`
  await pg.insertInto('Organization').values({id: orgId, name: 'Support Thread Org'}).execute()
  customerId = await insertUser('Customer')
  staffId = await insertUser('Staff')
  await pg
    .insertInto('OrganizationUser')
    .values({id: generateUID(), orgId, userId: customerId})
    .execute()
  const thread = await pg
    .insertInto('SupportThread')
    .values({orgId, subject: 'Trial', startedBy: customerId})
    .returning('id')
    .executeTakeFirstOrThrow()
  threadId = thread.id
  await pg
    .insertInto('SupportThreadMember')
    .values({threadId, userId: customerId, isStaff: false})
    .execute()
  await pg
    .insertInto('SupportThreadMember')
    .values({threadId, userId: staffId, isStaff: true})
    .execute()
  await send(customerId, 'Could we get 2 more weeks?')
  await send(staffId, 'Trial extension approved by Sales', {isStaffAuthor: true, isInternal: true})
})

afterAll(async () => {
  if (originalSupportChatEnabled === undefined) delete process.env.SUPPORT_CHAT_ENABLED
  else process.env.SUPPORT_CHAT_ENABLED = originalSupportChatEnabled
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', [customerId, staffId]).execute()
  await pg.destroy()
})

test('a customer reading through a dataloader that already holds an su read gets no internal notes', async () => {
  const dataLoader = getNewDataLoader('SupportThread.test')
  await dataLoader.get('supportMessagesByThreadId').load(threadId)
  const thread = await dataLoader.get('supportThreads').loadNonNull(threadId)
  const customerMessages = await resolveMessages(
    thread,
    {},
    {authToken: new AuthToken({sub: customerId, tms: []}), dataLoader},
    info
  )
  expect(customerMessages.map(({isInternal}) => isInternal)).toEqual([false])
  const staffMessages = await resolveMessages(
    thread,
    {},
    {authToken: new AuthToken({sub: staffId, tms: [], rol: 'su'}), dataLoader},
    info
  )
  expect(staffMessages.map(({isInternal}) => isInternal)).toEqual([false, true])
  dataLoader.dispose()
})

test('lastMessage skips an internal note even when the dataloader already holds it', async () => {
  const dataLoader = getNewDataLoader('SupportThread.test')
  await dataLoader.get('supportMessagesByThreadId').load(threadId)
  const thread = await dataLoader.get('supportThreads').loadNonNull(threadId)
  const lastMessage = await resolveLastMessage(
    thread,
    {},
    {authToken: new AuthToken({sub: customerId, tms: []}), dataLoader},
    info
  )
  expect(lastMessage).toMatchObject({
    isInternal: false,
    plaintextContent: 'Could we get 2 more weeks?'
  })
  dataLoader.dispose()
})

describe('the rule on every SupportThread field', () => {
  const resolveTypeRule = async (authToken: AuthToken) => {
    if (!supportThreadRule) throw new Error('SupportThread has no rule on all of its fields')
    const dataLoader = getNewDataLoader('SupportThread.test')
    const result = await supportThreadRule.resolve(
      {id: threadId},
      {},
      {authToken, dataLoader, _shield: {cache: {}}} as unknown as ResolveArgs[2],
      {
        fieldName: 'messages',
        operation: {operation: 'query'}
      } as unknown as GraphQLResolveInfo,
      {hashFunction: hash} as unknown as ResolveArgs[4]
    )
    dataLoader.dispose()
    return result
  }

  beforeEach(() => {
    process.env.SUPPORT_CHAT_ENABLED = 'true'
  })

  test('lets a member of the thread on the web app read it', async () => {
    expect(await resolveTypeRule(new AuthToken({sub: customerId, tms: []}))).toBe(true)
  })

  test.each([undefined, 'false', 'TRUE'])(
    'refuses a member when SUPPORT_CHAT_ENABLED=%s',
    async (value) => {
      if (value === undefined) delete process.env.SUPPORT_CHAT_ENABLED
      else process.env.SUPPORT_CHAT_ENABLED = value
      expect(await resolveTypeRule(new AuthToken({sub: customerId, tms: []}))).toMatchObject({
        extensions: {code: 'NOT_IMPLEMENTED'}
      })
    }
  )

  test.each([
    ['a member', () => ({sub: customerId, tms: []})],
    [
      'a superuser outside the thread',
      () => ({sub: 'supportThreadStranger', tms: [], rol: 'su' as const})
    ]
  ])('refuses %s whose token is not for the web app', async (_name, tokenFields) => {
    expect(await resolveTypeRule(new AuthToken({...tokenFields(), aud: 'mcp'}))).toMatchObject({
      extensions: {code: 'FORBIDDEN'}
    })
  })
})
