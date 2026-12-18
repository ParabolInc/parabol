import {execute, type GraphQLResolveInfo, parse} from 'graphql'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import {hydrateDataLoader} from '../../../../dataloader/hydrateDataLoader'
import {serializeDataLoader} from '../../../../dataloader/serializeDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import buildSupportTestSchema from '../../../../support/__tests__/buildSupportTestSchema'
import doc from '../../../../support/__tests__/doc'
import insertSupportMessage from '../../../../support/insertSupportMessage'
import parseSupportMessageContent from '../../../../support/parseSupportMessageContent'
import SupportThreadId from '../../../../support/SupportThreadId'
import type {GQLContext} from '../../../graphql'
import addSupportThreadMember from '../../mutations/addSupportThreadMember'
import type {MutationAddSupportThreadMemberArgs, ResolverFn} from '../../resolverTypes'
import AddSupportThreadMemberPayload, {
  type AddSupportThreadMemberPayloadSource
} from '../AddSupportThreadMemberPayload'
import SupportMessage from '../SupportMessage'
import SupportThread from '../SupportThread'

jest.mock('../../../../utils/publish', () => ({__esModule: true, default: jest.fn()}))

const pg = getKysely()
const info = {} as GraphQLResolveInfo
const originalSupportChatEnabled = process.env.SUPPORT_CHAT_ENABLED

const addMember = addSupportThreadMember as ResolverFn<
  AddSupportThreadMemberPayloadSource,
  {},
  Pick<GQLContext, 'authToken' | 'dataLoader' | 'socketId'>,
  MutationAddSupportThreadMemberArgs
>

const schema = buildSupportTestSchema({
  AddSupportThreadMemberPayload,
  SupportThread,
  SupportMessage
})

const SUBSCRIPTION_EVENT = parse(`subscription {
  notificationSubscription {
    fieldName
    AddSupportThreadMemberPayload {
      thread {
        unreadCount
        startedBy { userId picture isStaff }
        members { userId picture isStaff }
        messages { plaintextContent isInternal author { userId picture isStaff } }
      }
      user { id }
    }
  }
}`)

const STAFF_PICTURE = 'https://example.com/staff.png'
const NOTE_TEXT = 'Trial extension approved by Sales'

let orgId: string
let customerId: string
let teammateId: string
let staffId: string
let threadId: number

const insertUser = async (label: string, picture = 'https://example.com/pic.png') => {
  const id = `addSupportMember${label}|${generateUID()}`
  await pg
    .insertInto('User')
    .values({id, email: `${id}@example.com`, picture, preferredName: id})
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
  process.env.SUPPORT_CHAT_ENABLED = 'true'
  orgId = `addSupportMemberOrg|${generateUID()}`
  await pg.insertInto('Organization').values({id: orgId, name: 'Add Support Member Org'}).execute()
  customerId = await insertUser('Customer')
  teammateId = await insertUser('Teammate')
  staffId = await insertUser('Staff', STAFF_PICTURE)
  await pg
    .insertInto('OrganizationUser')
    .values([
      {id: generateUID(), orgId, userId: customerId, role: null},
      {id: generateUID(), orgId, userId: teammateId, role: null}
    ])
    .execute()
  const thread = await pg
    .insertInto('SupportThread')
    .values({orgId, subject: 'Trial', startedBy: customerId})
    .returning('id')
    .executeTakeFirstOrThrow()
  threadId = thread.id
  await pg
    .insertInto('SupportThreadMember')
    .values([
      {threadId, userId: customerId, isStaff: false},
      {threadId, userId: staffId, isStaff: true}
    ])
    .execute()
  await send(customerId, 'Could we get 2 more weeks?')
  await send(staffId, 'Done, extended to Dec 14', {isStaffAuthor: true})
  await send(staffId, NOTE_TEXT, {isStaffAuthor: true, isInternal: true})
})

afterAll(async () => {
  if (originalSupportChatEnabled === undefined) delete process.env.SUPPORT_CHAT_ENABLED
  else process.env.SUPPORT_CHAT_ENABLED = originalSupportChatEnabled
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', [customerId, teammateId, staffId]).execute()
  await pg.destroy()
})

type SuperUserDataLoader = ReturnType<typeof getNewDataLoader>

const getSameDataLoader = async (suDataLoader: SuperUserDataLoader) => suDataLoader

const getHydratedDataLoader = async (suDataLoader: SuperUserDataLoader) =>
  hydrateDataLoader(
    `hydrated:${generateUID()}`,
    await serializeDataLoader(suDataLoader.dataLoaderWorker)
  )

test.each([
  ['the dataloader the mutation shared', getSameDataLoader],
  ['a copy of it hydrated on another server', getHydratedDataLoader]
])(
  'a customer added by a superuser resolves the event on %s without internal notes or staff identity',
  async (_where, getSubscriberDataLoader) => {
    await pg
      .deleteFrom('SupportThreadMember')
      .where('threadId', '=', threadId)
      .where('userId', '=', teammateId)
      .execute()
    const suDataLoader = getNewDataLoader('AddSupportThreadMemberPayload.test')
    let subscriberDataLoader: SuperUserDataLoader | undefined
    try {
      await suDataLoader.get('supportThreadMembersByThreadId').load(threadId)
      await addMember(
        {},
        {threadId: SupportThreadId.join(threadId), userId: teammateId},
        {
          authToken: new AuthToken({sub: staffId, tms: [], rol: 'su'}),
          dataLoader: suDataLoader,
          socketId: 'superuserSocket'
        },
        info
      )
      const suNotes = await suDataLoader.get('supportMessagesByThreadId').load(threadId)
      expect(suNotes.map(({isInternal}) => isInternal)).toEqual([false, false, true])

      subscriberDataLoader = await getSubscriberDataLoader(suDataLoader)
      const result = await execute({
        schema,
        document: SUBSCRIPTION_EVENT,
        rootValue: {
          notificationSubscription: {
            fieldName: 'AddSupportThreadMemberPayload',
            AddSupportThreadMemberPayload: {threadId}
          }
        },
        contextValue: {
          authToken: new AuthToken({sub: teammateId, tms: []}),
          dataLoader: subscriberDataLoader
        }
      })
      expect(result.errors).toBeUndefined()
      const {thread, user} = (
        result.data as {
          notificationSubscription: {
            AddSupportThreadMemberPayload: {
              thread: {
                unreadCount: number
                members: {userId: string | null; picture: string; isStaff: boolean}[]
                messages: {plaintextContent: string; isInternal: boolean}[]
              }
              user: {id: string}
            }
          }
        }
      ).notificationSubscription.AddSupportThreadMemberPayload
      expect(user).toEqual({id: teammateId})
      expect(thread.unreadCount).toBe(2)
      expect(thread.messages.map(({isInternal}) => isInternal)).toEqual([false, false])
      expect(thread.members).toHaveLength(3)
      expect(thread.members).toContainEqual({
        userId: null,
        picture: expect.stringMatching(/mark-color@3x\.png$/),
        isStaff: true
      })
      const serialized = JSON.stringify(result)
      expect(serialized).not.toContain(NOTE_TEXT)
      expect(serialized).not.toContain(staffId)
      expect(serialized).not.toContain(STAFF_PICTURE)
    } finally {
      suDataLoader.dispose()
      subscriberDataLoader?.dispose()
    }
  }
)
