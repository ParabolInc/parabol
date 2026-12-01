import getKysely from '../postgres/getKysely'
import doc from '../support/__tests__/doc'
import SupportMessageId from '../support/SupportMessageId'
import SupportThreadId from '../support/SupportThreadId'
import {createPatBearerToken, sendPublic, signUp} from './common'
import {
  allGrants,
  CREATE,
  INBOX,
  impersonationCookie,
  SET_STATUS,
  seedForNewCustomer,
  snapshotSupportThread,
  superUserCookie
} from './supportTestHelpers'

const pg = getKysely()

afterAll(async () => {
  await pg.destroy()
})

const STAFF_ADD = `mutation StaffAddSupportMessage($threadId: ID!, $content: String!, $isInternal: Boolean) { addSupportMessage(threadId: $threadId, content: $content, isInternal: $isInternal) { thread { status members { userId isStaff } } message { id isInternal author { userId isStaff } } } }`
const CUSTOMER_READ = `query CustomerReadsThread($id: ID!) { viewer { supportThread(id: $id) { messages { plaintextContent isInternal author { userId name picture isStaff } } lastMessage { plaintextContent } } } }`

type Customer = Awaited<ReturnType<typeof signUp>>
type SeededCustomer = Awaited<ReturnType<typeof seedForNewCustomer>>
type WriteCredential = {cookie: string} | {bearerToken: string}
type InboxEdge = {node: {id: string}}

const startThread = async (customer: Customer, text: string) => {
  const createResult = await sendPublic({
    query: CREATE,
    variables: {orgId: customer.orgId, content: doc(text)},
    cookie: customer.cookie
  })
  expect(createResult.errors).toBeUndefined()
  return createResult.data.createSupportThread.thread.id as string
}

const resolveThread = async (customer: Customer, threadId: string) => {
  const resolveResult = await sendPublic({
    query: SET_STATUS,
    variables: {threadId, status: 'resolved'},
    cookie: customer.cookie
  })
  expect(resolveResult.errors).toBeUndefined()
}

const countRowsWrittenBy = async (userId: string) => {
  const [{count: memberRows}, {count: messageRows}] = await Promise.all([
    pg
      .selectFrom('SupportThreadMember')
      .select((eb) => eb.fn.countAll().as('count'))
      .where('userId', '=', userId)
      .executeTakeFirstOrThrow(),
    pg
      .selectFrom('SupportMessage')
      .select((eb) => eb.fn.countAll().as('count'))
      .where('createdBy', '=', userId)
      .executeTakeFirstOrThrow()
  ])
  return {memberRows: Number(memberRows), messageRows: Number(messageRows)}
}

test('a superuser who is not in the thread replies as Parabol Support, and the thread stays resolved', async () => {
  const [customer, superUser] = await Promise.all([signUp(), signUp()])
  const threadId = await startThread(customer, 'Where did my retro go?')
  await resolveThread(customer, threadId)
  const replyResult = await sendPublic({
    query: STAFF_ADD,
    variables: {threadId, content: doc('It is under your team’s past meetings.')},
    cookie: superUserCookie(superUser)
  })
  expect(replyResult.errors).toBeUndefined()
  expect(replyResult.data.addSupportMessage).toMatchObject({
    thread: {status: 'resolved'},
    message: {isInternal: false, author: {userId: superUser.userId, isStaff: true}}
  })
  expect(replyResult.data.addSupportMessage.thread.members).toContainEqual({
    userId: superUser.userId,
    isStaff: true
  })
  const customerView = await sendPublic({
    query: CUSTOMER_READ,
    variables: {id: threadId},
    cookie: customer.cookie
  })
  expect(customerView.errors).toBeUndefined()
  expect(customerView.data.viewer.supportThread.messages[1].author).toEqual({
    userId: null,
    name: expect.any(String),
    picture: expect.stringMatching(/mark-color@3x\.png$/),
    isStaff: true
  })
  const replyId = SupportMessageId.split(replyResult.data.addSupportMessage.message.id)!
  const [{createdAt: replyCreatedAt}, {lastSeenAt: superUserLastSeenAt}] = await Promise.all([
    pg
      .selectFrom('SupportMessage')
      .select('createdAt')
      .where('id', '=', replyId)
      .executeTakeFirstOrThrow(),
    pg
      .selectFrom('SupportThreadMember')
      .select('lastSeenAt')
      .where('threadId', '=', SupportThreadId.split(threadId)!)
      .where('userId', '=', superUser.userId)
      .executeTakeFirstOrThrow()
  ])
  expect(superUserLastSeenAt).toEqual(replyCreatedAt)
})

test('an internal note reaches staff and never the customer and leaves the thread waiting; a reply then stops it waiting', async () => {
  const [customer, superUser] = await Promise.all([signUp(), signUp()])
  const threadId = await startThread(customer, 'Billing question')
  const noteResult = await sendPublic({
    query: STAFF_ADD,
    variables: {threadId, content: doc('Approved by Sales'), isInternal: true},
    cookie: superUserCookie(superUser)
  })
  expect(noteResult.errors).toBeUndefined()
  expect(noteResult.data.addSupportMessage.message.isInternal).toBe(true)
  const customerView = await sendPublic({
    query: CUSTOMER_READ,
    variables: {id: threadId},
    cookie: customer.cookie
  })
  expect(customerView.errors).toBeUndefined()
  expect(
    customerView.data.viewer.supportThread.messages.map(
      ({isInternal}: {isInternal: boolean}) => isInternal
    )
  ).toEqual([false])
  expect(customerView.data.viewer.supportThread.lastMessage.plaintextContent).toBe(
    'Billing question'
  )
  expect(JSON.stringify(customerView)).not.toContain('Approved by Sales')
  const waitingThreadIds = async () => {
    const inboxResult = await sendPublic({
      query: INBOX,
      variables: {filter: 'waitingOnUs', search: customer.orgId, first: 10},
      cookie: superUserCookie(superUser)
    })
    expect(inboxResult.errors).toBeUndefined()
    return inboxResult.data.viewer.supportInbox.threads.edges.map(({node}: InboxEdge) => node.id)
  }
  expect(await waitingThreadIds()).toEqual([threadId])
  const replyResult = await sendPublic({
    query: STAFF_ADD,
    variables: {threadId, content: doc('Sales approved paying by invoice.')},
    cookie: superUserCookie(superUser)
  })
  expect(replyResult.errors).toBeUndefined()
  expect(await waitingThreadIds()).toEqual([])
})

test('a customer cannot write an internal note, and nothing changes', async () => {
  const seededCustomer = await seedForNewCustomer()
  const {customer} = seededCustomer
  const threadBefore = await snapshotSupportThread(seededCustomer, customer.userId)
  const noteResult = await sendPublic({
    query: STAFF_ADD,
    variables: {
      threadId: SupportThreadId.join(seededCustomer.threadId),
      content: doc('Psst'),
      isInternal: true
    },
    cookie: customer.cookie
  })
  expect(noteResult.errors?.[0]).toMatchObject({
    message: 'Not Parabol Admin',
    extensions: {code: 'FORBIDDEN'}
  })
  expect(await snapshotSupportThread(seededCustomer, customer.userId)).toEqual(threadBefore)
})

test('a Parabol employee who is a customer member still writes as a customer, and reopens a resolved thread', async () => {
  const customer = await signUp()
  const threadId = await startThread(customer, 'Can we pay by invoice?')
  await resolveThread(customer, threadId)
  const replyResult = await sendPublic({
    query: STAFF_ADD,
    variables: {threadId, content: doc('One more question about invoices')},
    cookie: superUserCookie(customer)
  })
  expect(replyResult.errors).toBeUndefined()
  expect(replyResult.data.addSupportMessage).toMatchObject({
    thread: {status: 'open'},
    message: {author: {userId: customer.userId, isStaff: false}}
  })
})

test.each([
  ['a made-up thread id', SupportThreadId.join(999999999)],
  ['a thread id that does not parse', 'not-a-thread']
])('a superuser replying to %s is not found, and nothing is written', async (_idName, threadId) => {
  const superUser = await signUp()
  const replyResult = await sendPublic({
    query: STAFF_ADD,
    variables: {threadId, content: doc('Is anyone here?')},
    cookie: superUserCookie(superUser)
  })
  expect(replyResult.errors?.[0]).toMatchObject({
    message: 'Support thread not found',
    extensions: {code: 'NOT_FOUND'}
  })
  expect(await countRowsWrittenBy(superUser.userId)).toEqual({memberRows: 0, messageRows: 0})
})

test.each<[string, string, (seededCustomer: SeededCustomer) => Promise<WriteCredential>]>([
  [
    'an impersonation session',
    'An impersonation session cannot do this',
    async ({customer, staff}) => ({cookie: impersonationCookie(customer, staff.userId)})
  ],
  [
    'a personal access token',
    'This kind of access token cannot do this',
    async ({customer}) => ({
      bearerToken: await createPatBearerToken(
        customer.cookie,
        ['USERS_READ', 'USERS_WRITE'],
        allGrants
      )
    })
  ]
])('a note from %s is refused', async (_credentialName, message, getCredential) => {
  const seededCustomer = await seedForNewCustomer()
  const credential = await getCredential(seededCustomer)
  const threadBefore = await snapshotSupportThread(seededCustomer, seededCustomer.customer.userId)
  const noteResult = await sendPublic({
    query: STAFF_ADD,
    variables: {
      threadId: SupportThreadId.join(seededCustomer.threadId),
      content: doc('Psst'),
      isInternal: true
    },
    ...credential
  })
  expect(noteResult.errors?.[0]).toMatchObject({message, extensions: {code: 'FORBIDDEN'}})
  expect(await snapshotSupportThread(seededCustomer, seededCustomer.customer.userId)).toEqual(
    threadBefore
  )
})
