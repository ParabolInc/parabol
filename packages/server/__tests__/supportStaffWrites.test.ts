import getKysely from '../postgres/getKysely'
import doc from '../support/__tests__/doc'
import {STAFF_REPLY_TEXT} from '../support/__tests__/supportSeed'
import SupportMessageId from '../support/SupportMessageId'
import SupportThreadId from '../support/SupportThreadId'
import {createPatBearerToken, sendPublic, signUp} from './common'
import {
  ADD,
  ADD_MEMBER,
  allGrants,
  CREATE,
  countMemberRows,
  countOrgThreads,
  INBOX,
  impersonationCookie,
  joinOrg,
  SEEN,
  SET_STATUS,
  SUPPORT_THREADS,
  seedForNewCustomer,
  snapshotSupportThread,
  superUserCookie
} from './supportTestHelpers'

const pg = getKysely()

afterAll(async () => {
  await pg.destroy()
})

const STAFF_ADD = `mutation StaffAddSupportMessage($threadId: ID!, $content: String!, $isInternal: Boolean) { addSupportMessage(threadId: $threadId, content: $content, isInternal: $isInternal) { thread { status members { userId isStaff } } message { id isInternal author { userId isStaff } } } }`
const READ_THREAD = `query ReadSupportThread($id: ID!) { viewer { supportThread(id: $id) { unreadCount members { userId isStaff } messages { plaintextContent isInternal author { userId name picture isStaff } } lastMessage { plaintextContent } } } }`
const CUSTOMER_READ_RESOLVER = `query CustomerReadsResolver($id: ID!) { viewer { supportThread(id: $id) { status resolvedBy { userId isStaff picture } } } }`
const START_AS_STAFF = `mutation StartSupportThreadAsStaff($orgId: ID!, $content: String!) { createSupportThread(orgId: $orgId, content: $content, isStaffStarted: true) { thread { id subject isStaffStarted startedBy { userId isStaff } members { userId isStaff } messages { plaintextContent author { userId isStaff } } } user { supportInbox { openCount } } } }`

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

const getMemberRow = (threadId: number, userId: string) =>
  pg
    .selectFrom('SupportThreadMember')
    .select('isStaff')
    .where('threadId', '=', threadId)
    .where('userId', '=', userId)
    .executeTakeFirst()

const getThreadStatusFields = (threadId: string) =>
  pg
    .selectFrom('SupportThread')
    .select(['status', 'resolvedAt', 'resolvedBy', 'lastMessageAt'])
    .where('id', '=', SupportThreadId.split(threadId)!)
    .executeTakeFirstOrThrow()

const getOrgName = async (orgId: string) => {
  const {name} = await pg
    .selectFrom('Organization')
    .select('name')
    .where('id', '=', orgId)
    .executeTakeFirstOrThrow()
  return name
}

const setOrgRole = (
  orgId: string,
  userId: string,
  role: 'BILLING_LEADER' | 'ORG_ADMIN' | null,
  removedAt: Date | null = null
) =>
  pg
    .updateTable('OrganizationUser')
    .set({role, removedAt})
    .where('orgId', '=', orgId)
    .where('userId', '=', userId)
    .execute()

const startAsStaff = (orgId: string, credential: WriteCredential, content: string) =>
  sendPublic({query: START_AS_STAFF, variables: {orgId, content}, ...credential})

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
    query: READ_THREAD,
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
    query: READ_THREAD,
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
  expect(customerView.data.viewer.supportThread.unreadCount).toBe(0)
  expect(customerView.data.viewer.supportThread.members).toEqual([
    {userId: customer.userId, isStaff: false},
    {userId: null, isStaff: true}
  ])
  const superUserView = await sendPublic({
    query: READ_THREAD,
    variables: {id: threadId},
    cookie: superUserCookie(superUser)
  })
  expect(superUserView.errors).toBeUndefined()
  expect(superUserView.data.viewer.supportThread.messages).toContainEqual(
    expect.objectContaining({plaintextContent: 'Approved by Sales', isInternal: true})
  )
  expect(superUserView.data.viewer.supportThread.members).toContainEqual({
    userId: superUser.userId,
    isStaff: true
  })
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

test('a Parabol employee who is a customer member writes an internal note as a customer, only staff read it, and the thread stays as it was', async () => {
  const customer = await signUp()
  const threadId = await startThread(customer, 'Can we pay by invoice?')
  await resolveThread(customer, threadId)
  const threadStatusBefore = await getThreadStatusFields(threadId)
  const noteResult = await sendPublic({
    query: STAFF_ADD,
    variables: {threadId, content: doc('Checked with Sales myself'), isInternal: true},
    cookie: superUserCookie(customer)
  })
  expect(noteResult.errors).toBeUndefined()
  expect(noteResult.data.addSupportMessage.message).toMatchObject({
    isInternal: true,
    author: {userId: customer.userId, isStaff: false}
  })
  const internalFlagsReadWith = async (cookie: string) => {
    const readResult = await sendPublic({query: READ_THREAD, variables: {id: threadId}, cookie})
    expect(readResult.errors).toBeUndefined()
    return readResult.data.viewer.supportThread.messages.map(
      ({isInternal}: {isInternal: boolean}) => isInternal
    )
  }
  expect(await internalFlagsReadWith(customer.cookie)).toEqual([false])
  expect(await internalFlagsReadWith(superUserCookie(customer))).toEqual([false, true])
  expect(await getThreadStatusFields(threadId)).toEqual(threadStatusBefore)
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

test('a superuser who is not in the thread resolves it, joins as staff, and the customer sees Parabol Support resolved it', async () => {
  const [customer, superUser] = await Promise.all([signUp(), signUp()])
  const threadId = await startThread(customer, 'How do I export a retro?')
  const resolveResult = await sendPublic({
    query: SET_STATUS,
    variables: {threadId, status: 'resolved'},
    cookie: superUserCookie(superUser)
  })
  expect(resolveResult.errors).toBeUndefined()
  expect(await getMemberRow(SupportThreadId.split(threadId)!, superUser.userId)).toEqual({
    isStaff: true
  })
  const customerView = await sendPublic({
    query: CUSTOMER_READ_RESOLVER,
    variables: {id: threadId},
    cookie: customer.cookie
  })
  expect(customerView.errors).toBeUndefined()
  expect(customerView.data.viewer.supportThread).toEqual({
    status: 'resolved',
    resolvedBy: {
      userId: null,
      isStaff: true,
      picture: expect.stringMatching(/mark-color@3x\.png$/)
    }
  })
})

test('a superuser reopens a resolved thread', async () => {
  const [customer, superUser] = await Promise.all([signUp(), signUp()])
  const threadId = await startThread(customer, 'My invoice is wrong')
  await resolveThread(customer, threadId)
  const reopenResult = await sendPublic({
    query: SET_STATUS,
    variables: {threadId, status: 'open'},
    cookie: superUserCookie(superUser)
  })
  expect(reopenResult.errors).toBeUndefined()
  expect(reopenResult.data.setSupportThreadStatus.thread).toMatchObject({
    status: 'open',
    resolvedAt: null,
    resolvedBy: null
  })
  expect(await getMemberRow(SupportThreadId.split(threadId)!, superUser.userId)).toEqual({
    isStaff: true
  })
})

test('a superuser who resolves a thread that is already resolved joins as staff, and the resolution stays the customer’s', async () => {
  const [customer, superUser] = await Promise.all([signUp(), signUp()])
  const threadId = await startThread(customer, 'All sorted, thanks')
  await resolveThread(customer, threadId)
  const threadStatusBefore = await getThreadStatusFields(threadId)
  expect(threadStatusBefore).toMatchObject({status: 'resolved', resolvedBy: customer.userId})
  const resolveResult = await sendPublic({
    query: SET_STATUS,
    variables: {threadId, status: 'resolved'},
    cookie: superUserCookie(superUser)
  })
  expect(resolveResult.errors).toBeUndefined()
  expect(await getThreadStatusFields(threadId)).toEqual(threadStatusBefore)
  expect(await getMemberRow(SupportThreadId.split(threadId)!, superUser.userId)).toEqual({
    isStaff: true
  })
})

test.each([
  ['a made-up thread id', SupportThreadId.join(999999999)],
  ['a thread id that does not parse', 'not-a-thread']
])(
  'a superuser resolving %s is not found, and no member row appears',
  async (_idName, threadId) => {
    const superUser = await signUp()
    const resolveResult = await sendPublic({
      query: SET_STATUS,
      variables: {threadId, status: 'resolved'},
      cookie: superUserCookie(superUser)
    })
    expect(resolveResult.errors?.[0]).toMatchObject({
      message: 'Support thread not found',
      extensions: {code: 'NOT_FOUND'}
    })
    expect(await countRowsWrittenBy(superUser.userId)).toEqual({memberRows: 0, messageRows: 0})
  }
)

test('a superuser who adds someone joins as staff', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const [teammate, superUser] = await Promise.all([joinOrg(customer), signUp()])
  const addResult = await sendPublic({
    query: ADD_MEMBER,
    variables: {threadId: SupportThreadId.join(threadId), userId: teammate.userId},
    cookie: superUserCookie(superUser)
  })
  expect(addResult.errors).toBeUndefined()
  expect(await getMemberRow(threadId, superUser.userId)).toEqual({isStaff: true})
  expect(await getMemberRow(threadId, teammate.userId)).toEqual({isStaff: false})
})

test('a superuser in the organization who adds themselves joins as staff', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const teammate = await joinOrg(customer)
  const addResult = await sendPublic({
    query: ADD_MEMBER,
    variables: {threadId: SupportThreadId.join(threadId), userId: teammate.userId},
    cookie: superUserCookie(teammate)
  })
  expect(addResult.errors).toBeUndefined()
  expect(await getMemberRow(threadId, teammate.userId)).toEqual({isStaff: true})
})

test.each([
  ['a made-up thread id', SupportThreadId.join(999999999)],
  ['a thread id that does not parse', 'not-a-thread']
])(
  'a superuser adding someone to %s is not found, and nothing is written',
  async (_idName, threadId) => {
    const [customer, superUser] = await Promise.all([signUp(), signUp()])
    const addResult = await sendPublic({
      query: ADD_MEMBER,
      variables: {threadId, userId: customer.userId},
      cookie: superUserCookie(superUser)
    })
    expect(addResult.errors?.[0]).toMatchObject({
      message: 'Support thread not found',
      extensions: {code: 'NOT_FOUND'}
    })
    expect(await countRowsWrittenBy(superUser.userId)).toEqual({memberRows: 0, messageRows: 0})
    expect(await countRowsWrittenBy(customer.userId)).toEqual({memberRows: 0, messageRows: 0})
  }
)

test('a superuser who has not written in a thread cannot mark it seen, and gets no member row', async () => {
  const {threadId, staffReplyId} = await seedForNewCustomer()
  const superUser = await signUp()
  const seenResult = await sendPublic({
    query: SEEN,
    variables: {
      threadId: SupportThreadId.join(threadId),
      messageId: SupportMessageId.join(staffReplyId)
    },
    cookie: superUserCookie(superUser)
  })
  expect(seenResult.errors?.[0]).toMatchObject({
    message: 'Support thread not found',
    extensions: {code: 'NOT_FOUND'}
  })
  expect(await countMemberRows(threadId, superUser.userId)).toBe(0)
})

test('a superuser starts a thread with every billing leader and org admin, and nobody else', async () => {
  const customer = await signUp()
  const [_plainMember, orgAdmin, leaver] = await Promise.all([
    joinOrg(customer),
    joinOrg(customer),
    joinOrg(customer)
  ])
  await Promise.all([
    setOrgRole(customer.orgId, orgAdmin.userId, 'ORG_ADMIN'),
    setOrgRole(customer.orgId, leaver.userId, 'BILLING_LEADER', new Date())
  ])
  const superUser = await signUp()
  const staffStartResult = await startAsStaff(
    customer.orgId,
    {cookie: superUserCookie(superUser)},
    doc("You're over the free plan", 'Happy to talk through options.')
  )
  expect(staffStartResult.errors).toBeUndefined()
  expect(staffStartResult.data.createSupportThread.thread).toMatchObject({
    subject: "You're over the free plan",
    isStaffStarted: true,
    startedBy: {userId: superUser.userId, isStaff: true},
    messages: [{author: {userId: superUser.userId, isStaff: true}}]
  })
  expect(staffStartResult.data.createSupportThread.thread.members).toEqual(
    expect.arrayContaining([
      {userId: superUser.userId, isStaff: true},
      {userId: customer.userId, isStaff: false},
      {userId: orgAdmin.userId, isStaff: false}
    ])
  )
  expect(staffStartResult.data.createSupportThread.thread.members).toHaveLength(3)
  expect(staffStartResult.data.createSupportThread.user.supportInbox.openCount).toEqual(
    expect.any(Number)
  )
})

test('a billing leader sees the thread as started by Parabol Support, and a plain member does not see it', async () => {
  const customer = await signUp()
  const [plainMember, superUser] = await Promise.all([joinOrg(customer), signUp()])
  const staffStartResult = await startAsStaff(
    customer.orgId,
    {cookie: superUserCookie(superUser)},
    doc('Your renewal is coming up')
  )
  expect(staffStartResult.errors).toBeUndefined()
  const threadId = staffStartResult.data.createSupportThread.thread.id
  const [leaderView, plainMemberView] = await Promise.all([
    sendPublic({query: SUPPORT_THREADS, cookie: customer.cookie}),
    sendPublic({query: SUPPORT_THREADS, cookie: plainMember.cookie})
  ])
  expect(leaderView.errors).toBeUndefined()
  expect(plainMemberView.errors).toBeUndefined()
  expect(leaderView.data.viewer.supportThreads).toEqual([
    expect.objectContaining({
      id: threadId,
      isStaffStarted: true,
      startedBy: {userId: null, isStaff: true}
    })
  ])
  expect(plainMemberView.data.viewer.supportThreads).toEqual([])
})

test('a customer cannot start a thread as staff, even about their own org, and nothing is written', async () => {
  const customer = await signUp()
  const staffStartResult = await startAsStaff(
    customer.orgId,
    {cookie: customer.cookie},
    doc('Pretending to be Parabol')
  )
  expect(staffStartResult.errors?.[0]).toMatchObject({
    message: 'Not Parabol Admin',
    extensions: {code: 'FORBIDDEN'}
  })
  expect(await countOrgThreads(customer.orgId)).toBe(0)
})

test('a superuser who leaves out isStaffStarted cannot start a thread about an org they are not in', async () => {
  const [customer, superUser] = await Promise.all([signUp(), signUp()])
  const customerStartResult = await sendPublic({
    query: CREATE,
    variables: {orgId: customer.orgId, content: doc('Checking in on your plan')},
    cookie: superUserCookie(superUser)
  })
  expect(customerStartResult.errors?.[0]).toMatchObject({
    message: 'Viewer is not on Organization',
    extensions: {code: 'FORBIDDEN'}
  })
})

test('an org with no billing leaders is refused, and a made-up org is not found', async () => {
  const [customer, superUser] = await Promise.all([signUp(), signUp()])
  await setOrgRole(customer.orgId, customer.userId, null)
  const staffCredential = {cookie: superUserCookie(superUser)}
  const noLeadersResult = await startAsStaff(
    customer.orgId,
    staffCredential,
    doc('Is anyone in charge here?')
  )
  const madeUpOrgResult = await startAsStaff(
    'noSuchOrg',
    staffCredential,
    doc('Is anyone in charge here?')
  )
  expect(noLeadersResult.errors?.[0]).toMatchObject({
    message: `${await getOrgName(customer.orgId)} has no billing leaders to write to`,
    extensions: {code: 'CONFLICT'}
  })
  expect(madeUpOrgResult.errors?.[0]).toMatchObject({
    message: 'Organization not found',
    extensions: {code: 'NOT_FOUND'}
  })
  expect(await countOrgThreads(customer.orgId)).toBe(0)
})

test('a replayed staff start makes one thread', async () => {
  const [customer, superUser] = await Promise.all([signUp(), signUp()])
  const staffCredential = {cookie: superUserCookie(superUser)}
  const content = doc('Your trial ends Friday')
  const firstStartResult = await startAsStaff(customer.orgId, staffCredential, content)
  const replayedStartResult = await startAsStaff(customer.orgId, staffCredential, content)
  expect(firstStartResult.errors).toBeUndefined()
  expect(replayedStartResult.errors).toBeUndefined()
  expect(replayedStartResult.data.createSupportThread.thread.id).toBe(
    firstStartResult.data.createSupportThread.thread.id
  )
  expect(await countOrgThreads(customer.orgId)).toBe(1)
})

test('a superuser who is also a billing leader of the org is in their staff-started thread once, as staff', async () => {
  const customer = await signUp()
  const employee = await joinOrg(customer)
  await setOrgRole(customer.orgId, employee.userId, 'BILLING_LEADER')
  const staffStartResult = await startAsStaff(
    customer.orgId,
    {cookie: superUserCookie(employee)},
    doc('Checking in on your renewal')
  )
  expect(staffStartResult.errors).toBeUndefined()
  const {members} = staffStartResult.data.createSupportThread.thread
  expect(members.filter(({userId}: {userId: string}) => userId === employee.userId)).toEqual([
    {userId: employee.userId, isStaff: true}
  ])
  expect(members).toContainEqual({userId: customer.userId, isStaff: false})
})

test('a superuser on the org who starts as a customer and then as staff with the same words gets two threads', async () => {
  const customer = await signUp()
  const employee = await joinOrg(customer)
  const employeeCredential = {cookie: superUserCookie(employee)}
  const content = doc('A quick question about seats')
  const customerStartResult = await sendPublic({
    query: CREATE,
    variables: {orgId: customer.orgId, content},
    ...employeeCredential
  })
  const staffStartResult = await startAsStaff(customer.orgId, employeeCredential, content)
  expect(customerStartResult.errors).toBeUndefined()
  expect(staffStartResult.errors).toBeUndefined()
  expect(staffStartResult.data.createSupportThread.thread.id).not.toBe(
    customerStartResult.data.createSupportThread.thread.id
  )
  expect(await countOrgThreads(customer.orgId)).toBe(2)
})

test('a superuser who is the org’s only billing leader has nobody to write to as staff, and nothing is written', async () => {
  const customer = await signUp()
  const employee = await joinOrg(customer)
  await Promise.all([
    setOrgRole(customer.orgId, customer.userId, null),
    setOrgRole(customer.orgId, employee.userId, 'BILLING_LEADER')
  ])
  const staffStartResult = await startAsStaff(
    customer.orgId,
    {cookie: superUserCookie(employee)},
    doc('Is anyone else in charge here?')
  )
  expect(staffStartResult.errors?.[0]).toMatchObject({
    message: `${await getOrgName(customer.orgId)} has no billing leaders to write to`,
    extensions: {code: 'CONFLICT'}
  })
  expect(await countOrgThreads(customer.orgId)).toBe(0)
})

test.each<[string, string, (customer: Customer, superUser: Customer) => Promise<WriteCredential>]>([
  [
    'an impersonation session',
    'An impersonation session cannot do this',
    async (customer, superUser) => ({cookie: impersonationCookie(customer, superUser.userId)})
  ],
  [
    'a personal access token',
    'This kind of access token cannot do this',
    async (_customer, superUser) => ({
      bearerToken: await createPatBearerToken(
        superUserCookie(superUser),
        ['USERS_READ', 'USERS_WRITE'],
        allGrants
      )
    })
  ]
])('a staff start from %s is refused', async (_credentialName, message, getCredential) => {
  const [customer, superUser] = await Promise.all([signUp(), signUp()])
  const credential = await getCredential(customer, superUser)
  const staffStartResult = await startAsStaff(
    customer.orgId,
    credential,
    doc('We noticed something on your account')
  )
  expect(staffStartResult.errors?.[0]).toMatchObject({message, extensions: {code: 'FORBIDDEN'}})
  expect(await countOrgThreads(customer.orgId)).toBe(0)
})

test('a staffer who is no longer a superuser cannot open a thread they worked in, and can again as a superuser, who finds it by id and in supportInbox, never in supportThreads', async () => {
  const {customer, staff, threadId} = await seedForNewCustomer()
  const id = SupportThreadId.join(threadId)
  const readAs = async (cookie: string) => {
    const [listResult, openResult] = await Promise.all([
      sendPublic({query: SUPPORT_THREADS, cookie}),
      sendPublic({query: READ_THREAD, variables: {id}, cookie})
    ])
    expect(listResult.errors).toBeUndefined()
    expect(openResult.errors).toBeUndefined()
    return {
      listedThreadIds: listResult.data.viewer.supportThreads.map(
        (thread: {id: string}) => thread.id
      ),
      openedThread: openResult.data.viewer.supportThread
    }
  }
  expect(await readAs(staff.cookie)).toEqual({listedThreadIds: [], openedThread: null})
  expect(await readAs(superUserCookie(staff))).toEqual({
    listedThreadIds: [],
    openedThread: expect.objectContaining({lastMessage: {plaintextContent: STAFF_REPLY_TEXT}})
  })
  const inboxResult = await sendPublic({
    query: INBOX,
    variables: {filter: 'open', search: customer.orgId, first: 10},
    cookie: superUserCookie(staff)
  })
  expect(inboxResult.errors).toBeUndefined()
  expect(
    inboxResult.data.viewer.supportInbox.threads.edges.map(({node}: InboxEdge) => node.id)
  ).toEqual([id])
})

test.each<[string, string, (seededCustomer: SeededCustomer) => Promise<Record<string, string>>]>([
  [
    'reply',
    ADD,
    async ({threadId}) => ({
      threadId: SupportThreadId.join(threadId),
      content: doc('Still looking into it')
    })
  ],
  [
    'resolve the thread',
    SET_STATUS,
    async ({threadId}) => ({threadId: SupportThreadId.join(threadId), status: 'resolved'})
  ],
  [
    'add someone',
    ADD_MEMBER,
    async ({customer, threadId}) => ({
      threadId: SupportThreadId.join(threadId),
      userId: (await joinOrg(customer)).userId
    })
  ]
])(
  'a staffer who is no longer a superuser cannot %s, nothing is written, and they can again as a superuser',
  async (_write, query, getVariables) => {
    const seededCustomer = await seedForNewCustomer()
    const {customer, staff} = seededCustomer
    const variables = await getVariables(seededCustomer)
    const threadBefore = await snapshotSupportThread(seededCustomer, customer.userId)
    const formerStaffResult = await sendPublic({query, variables, cookie: staff.cookie})
    expect(formerStaffResult.errors?.[0]).toMatchObject({
      message: 'Support thread not found',
      extensions: {code: 'NOT_FOUND'}
    })
    expect(await snapshotSupportThread(seededCustomer, customer.userId)).toEqual(threadBefore)
    const superUserResult = await sendPublic({query, variables, cookie: superUserCookie(staff)})
    expect(superUserResult.errors).toBeUndefined()
    expect(await snapshotSupportThread(seededCustomer, customer.userId)).not.toEqual(threadBefore)
  }
)
