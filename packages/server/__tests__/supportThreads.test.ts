import AuthToken from '../database/types/AuthToken'
import getKysely from '../postgres/getKysely'
import doc from '../support/__tests__/doc'
import getSupportThreadSubject from '../support/getSupportThreadSubject'
import insertSupportMessage from '../support/insertSupportMessage'
import parseSupportMessageContent from '../support/parseSupportMessageContent'
import SupportThreadId from '../support/SupportThreadId'
import {
  createPersonalAccessToken,
  type PersonalAccessTokenGrants,
  sendPublic,
  signUp,
  toAuthCookie
} from './common'

const pg = getKysely()

afterAll(async () => {
  await pg.destroy()
})

const SUPPORT_THREADS = `query SupportThreadsList { viewer { supportThreads { id subject status isStaffStarted unreadCount resolvedAt organization { id } startedBy { userId isStaff } members { userId isStaff } messages { plaintextContent isInternal source author { userId name isStaff } } } } }`
const SUPPORT_THREAD = `query SupportThreadOne($id: ID!) { viewer { supportThread(id: $id) { id members { userId isStaff } messages { plaintextContent isInternal author { userId } } } } }`

const getInternalFlags = (res: {
  data: {viewer: {supportThread: {messages: {isInternal: boolean}[]}}}
}) => res.data.viewer.supportThread.messages.map(({isInternal}) => isInternal)

const CUSTOMER_TEXT = "We're still evaluating. Could we get 2 more weeks?"

const impersonationCookie = (customer: {userId: string; teamId: string}, staffId: string) =>
  toAuthCookie(
    new AuthToken({
      sub: customer.userId,
      tms: [customer.teamId],
      rol: 'impersonate',
      act: {sub: staffId}
    })
  )

const superUserCookie = (user: {userId: string}) =>
  toAuthCookie(new AuthToken({sub: user.userId, tms: [], rol: 'su'}))

const allGrants: PersonalAccessTokenGrants = {
  grantedOrgIds: null,
  grantedTeamIds: null,
  grantedPageIds: null
}

type SeededSupportThread = {
  threadId: number
  customerMessageId: number
  staffReplyId: number
  internalNoteId: number
}

const seedSupportThread = async ({
  orgId,
  customerId,
  staffId
}: {
  orgId: string
  customerId: string
  staffId: string
}): Promise<SeededSupportThread> => {
  const {id: threadId} = await pg
    .insertInto('SupportThread')
    .values({orgId, subject: getSupportThreadSubject(CUSTOMER_TEXT), startedBy: customerId})
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('SupportThreadMember')
    .values({threadId, userId: customerId, isStaff: false})
    .execute()
  await pg
    .insertInto('SupportThreadMember')
    .values({threadId, userId: staffId, isStaff: true})
    .execute()
  const send = (authorId: string, text: string, isStaffAuthor: boolean, isInternal = false) =>
    pg.transaction().execute((trx) =>
      insertSupportMessage(trx, {
        threadId,
        authorId,
        isStaffAuthor,
        isInternal,
        ...parseSupportMessageContent(doc(text))
      })
    )
  const customerMessageId = await send(customerId, CUSTOMER_TEXT, false)
  const staffReplyId = await send(staffId, 'Done. Your trial is extended to Dec 14.', true)
  const internalNoteId = await send(
    staffId,
    'Trial extension approved by Sales for Acme, 14 days.',
    true,
    true
  )
  return {threadId, customerMessageId, staffReplyId, internalNoteId}
}

const seedForNewCustomer = async () => {
  const [customer, staff] = await Promise.all([signUp(), signUp()])
  const seeded = await seedSupportThread({
    orgId: customer.orgId,
    customerId: customer.userId,
    staffId: staff.userId
  })
  return {customer, staff, ...seeded}
}

test('a member sees their thread, with staff by name only and no internal notes', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const res = await sendPublic({query: SUPPORT_THREADS, cookie: customer.cookie})
  expect(res.errors).toBeUndefined()
  expect(res.data.viewer.supportThreads).toEqual([
    {
      id: SupportThreadId.join(threadId),
      subject: CUSTOMER_TEXT,
      status: 'open',
      isStaffStarted: false,
      unreadCount: 1,
      resolvedAt: null,
      organization: {id: customer.orgId},
      startedBy: {userId: customer.userId, isStaff: false},
      members: [
        {userId: customer.userId, isStaff: false},
        {userId: null, isStaff: true}
      ],
      messages: [
        {
          plaintextContent: CUSTOMER_TEXT,
          isInternal: false,
          source: 'app',
          author: {userId: customer.userId, name: expect.any(String), isStaff: false}
        },
        {
          plaintextContent: 'Done. Your trial is extended to Dec 14.',
          isInternal: false,
          source: 'app',
          author: {userId: null, name: expect.any(String), isStaff: true}
        }
      ]
    }
  ])
})

test('someone outside the thread gets no threads, and null for a guessed id', async () => {
  const {threadId} = await seedForNewCustomer()
  const stranger = await signUp()
  const list = await sendPublic({query: SUPPORT_THREADS, cookie: stranger.cookie})
  const one = await sendPublic({
    query: SUPPORT_THREAD,
    variables: {id: SupportThreadId.join(threadId)},
    cookie: stranger.cookie
  })
  expect(list.errors).toBeUndefined()
  expect(list.data.viewer.supportThreads).toEqual([])
  expect(one).toMatchObject({data: {viewer: {supportThread: null}}})
  expect(one.errors).toBeUndefined()
})

test('an impersonation session reads the thread without its internal notes', async () => {
  const {customer, staff, threadId} = await seedForNewCustomer()
  const res = await sendPublic({
    query: SUPPORT_THREAD,
    variables: {id: SupportThreadId.join(threadId)},
    cookie: impersonationCookie(customer, staff.userId)
  })
  expect(res.errors).toBeUndefined()
  expect(getInternalFlags(res)).toEqual([false, false])
})

test('a superuser session reads internal notes and staff user ids', async () => {
  const {staff, threadId} = await seedForNewCustomer()
  const res = await sendPublic({
    query: SUPPORT_THREAD,
    variables: {id: SupportThreadId.join(threadId)},
    cookie: superUserCookie(staff)
  })
  expect(res.errors).toBeUndefined()
  expect(getInternalFlags(res)).toEqual([false, false, true])
  expect(res.data.viewer.supportThread.members).toContainEqual({
    userId: staff.userId,
    isStaff: true
  })
})

test('a superuser who is not in the thread reads it too', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const superUser = await signUp()
  const res = await sendPublic({
    query: SUPPORT_THREAD,
    variables: {id: SupportThreadId.join(threadId)},
    cookie: superUserCookie(superUser)
  })
  expect(res.errors).toBeUndefined()
  expect(getInternalFlags(res)).toEqual([false, false, true])
  expect(res.data.viewer.supportThread.members).toContainEqual({
    userId: customer.userId,
    isStaff: false
  })
})

test.each([
  ['with every grant', () => allGrants],
  [
    'limited to the customer’s org',
    (customer: {orgId: string}) => ({...allGrants, grantedOrgIds: [customer.orgId]})
  ]
])('a personal access token %s sees no support threads', async (_name, grantsFor) => {
  const {customer, threadId} = await seedForNewCustomer()
  const bearerToken = await createPersonalAccessToken(
    customer.cookie,
    ['USERS_READ', 'USERS_WRITE'],
    grantsFor(customer)
  )
  const list = await sendPublic({query: SUPPORT_THREADS, bearerToken})
  const one = await sendPublic({
    query: SUPPORT_THREAD,
    variables: {id: SupportThreadId.join(threadId)},
    bearerToken
  })
  expect(list.errors).toBeUndefined()
  expect(list.data.viewer.supportThreads).toEqual([])
  expect(one.errors).toBeUndefined()
  expect(one.data.viewer.supportThread).toBeNull()
})

test('a message from a deleted account shows no author', async () => {
  const {customer, staffReplyId} = await seedForNewCustomer()
  await pg
    .updateTable('SupportMessage')
    .set({createdBy: null})
    .where('id', '=', staffReplyId)
    .execute()
  const res = await sendPublic({query: SUPPORT_THREADS, cookie: customer.cookie})
  expect(res.errors).toBeUndefined()
  const {messages} = res.data.viewer.supportThreads[0]
  expect(messages[1].author).toBeNull()
})
