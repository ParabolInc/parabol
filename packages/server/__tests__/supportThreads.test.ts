import AuthToken from '../database/types/AuthToken'
import getKysely from '../postgres/getKysely'
import doc from '../support/__tests__/doc'
import getSupportThreadSubject from '../support/getSupportThreadSubject'
import insertSupportMessage from '../support/insertSupportMessage'
import parseSupportMessageContent from '../support/parseSupportMessageContent'
import SupportMessageId from '../support/SupportMessageId'
import SupportThreadId from '../support/SupportThreadId'
import {
  createPatBearerToken,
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

const SUPPORT_THREAD_PICTURES = `query SupportThreadPictures($id: ID!) { viewer { supportThread(id: $id) { members { isStaff picture } messages { author { isStaff picture } } } } }`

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
    pg.transaction().execute(async (trx) => {
      const {messageId} = await insertSupportMessage(trx, {
        threadId,
        authorId,
        isStaffAuthor,
        isInternal,
        ...parseSupportMessageContent(doc(text))
      })
      return messageId
    })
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
  const {members, messages} = res.data.viewer.supportThread
  expect(messages[1].author.userId).toBeNull()
  expect(members).toContainEqual({userId: null, isStaff: true})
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
  const bearerToken = await createPatBearerToken(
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

test('a member who left the org loses the thread, and gets it back on rejoining', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const id = SupportThreadId.join(threadId)
  const setRemovedAt = (removedAt: Date | null) =>
    pg
      .updateTable('OrganizationUser')
      .set({removedAt})
      .where('userId', '=', customer.userId)
      .where('orgId', '=', customer.orgId)
      .execute()
  const read = async () => {
    const list = await sendPublic({query: SUPPORT_THREADS, cookie: customer.cookie})
    const one = await sendPublic({query: SUPPORT_THREAD, variables: {id}, cookie: customer.cookie})
    expect(list.errors).toBeUndefined()
    expect(one.errors).toBeUndefined()
    return {listedIds: list.data.viewer.supportThreads.map(({id}: {id: string}) => id), one}
  }

  await setRemovedAt(new Date())
  const afterLeaving = await read()
  expect(afterLeaving.listedIds).toEqual([])
  expect(afterLeaving.one.data.viewer.supportThread).toBeNull()

  await setRemovedAt(null)
  const afterRejoining = await read()
  expect(afterRejoining.listedIds).toEqual([id])
  expect(afterRejoining.one.data.viewer.supportThread.id).toBe(id)
})

test.each([
  ['an undecodable code', 'supportThread:zzz'],
  ['a random string', 'not even an id'],
  ['the id of another kind of thing', SupportMessageId.join(1)]
])('%s gives null and no error', async (_name, id) => {
  const {customer} = await seedForNewCustomer()
  const res = await sendPublic({query: SUPPORT_THREAD, variables: {id}, cookie: customer.cookie})
  expect(res.errors).toBeUndefined()
  expect(res.data.viewer.supportThread).toBeNull()
})

test('a customer sees staff as the Parabol mark, and a superuser sees their real picture', async () => {
  const {customer, staff, threadId} = await seedForNewCustomer()
  const staffPicture = `https://example.com/User/${staff.userId}/picture/avatar.png`
  await pg.updateTable('User').set({picture: staffPicture}).where('id', '=', staff.userId).execute()
  const {picture: customerPicture} = await pg
    .selectFrom('User')
    .select('picture')
    .where('id', '=', customer.userId)
    .executeTakeFirstOrThrow()
  const variables = {id: SupportThreadId.join(threadId)}
  const getPictures = (res: {
    data: {
      viewer: {
        supportThread: {
          members: {isStaff: boolean; picture: string}[]
          messages: {author: {isStaff: boolean; picture: string}}[]
        }
      }
    }
  }) => {
    const {members, messages} = res.data.viewer.supportThread
    const authors = [...members, ...messages.map(({author}) => author)]
    return {
      staff: authors.filter(({isStaff}) => isStaff).map(({picture}) => picture),
      customer: authors.filter(({isStaff}) => !isStaff).map(({picture}) => picture)
    }
  }

  const asCustomer = await sendPublic({
    query: SUPPORT_THREAD_PICTURES,
    variables,
    cookie: customer.cookie
  })
  expect(asCustomer.errors).toBeUndefined()
  const customerView = getPictures(asCustomer)
  expect(customerView.staff).toHaveLength(2)
  customerView.staff.forEach((picture) => {
    expect(picture).toMatch(/mark-color@3x\.png$/)
    expect(picture).not.toContain(staff.userId)
  })
  expect(customerView.customer).toEqual([customerPicture, customerPicture])

  const asSuperUser = await sendPublic({
    query: SUPPORT_THREAD_PICTURES,
    variables,
    cookie: superUserCookie(staff)
  })
  expect(asSuperUser.errors).toBeUndefined()
  expect(getPictures(asSuperUser).staff).toEqual([staffPicture, staffPicture, staffPicture])
})
