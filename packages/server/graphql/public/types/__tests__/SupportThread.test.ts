import type {GraphQLResolveInfo} from 'graphql'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import type {SupportMessage, SupportThread as SupportThreadDB} from '../../../../postgres/types'
import doc from '../../../../support/__tests__/doc'
import insertSupportMessage from '../../../../support/insertSupportMessage'
import parseSupportMessageContent from '../../../../support/parseSupportMessageContent'
import type {GQLContext} from '../../../graphql'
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
      ...parseSupportMessageContent(doc(text))
    })
  )

beforeAll(async () => {
  orgId = `supportThreadOrg|${generateUID()}`
  await pg.insertInto('Organization').values({id: orgId, name: 'Support Thread Org'}).execute()
  customerId = await insertUser('Customer')
  staffId = await insertUser('Staff')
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
