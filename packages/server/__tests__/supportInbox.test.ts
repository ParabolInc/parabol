import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import doc from '../support/__tests__/doc'
import {CUSTOMER_TEXT, STAFF_REPLY_TEXT, seedSupportThread} from '../support/__tests__/supportSeed'
import insertSupportMessage from '../support/insertSupportMessage'
import parseSupportMessageContent from '../support/parseSupportMessageContent'
import SupportThreadId from '../support/SupportThreadId'
import {createPatBearerToken, sendPublic, signUp} from './common'
import {
  allGrants,
  CREATE,
  INBOX,
  impersonationCookie,
  seedForNewCustomer,
  superUserCookie
} from './supportTestHelpers'

const pg = getKysely()

type InboxResponse = Awaited<ReturnType<typeof sendPublic>>
type InboxThread = {
  id: string
  subject: string
  status: string
  lastMessage: {author: {isStaff: boolean} | null}
}
type InboxEdge = {cursor: string; node: InboxThread}
type SeededCustomer = Awaited<ReturnType<typeof seedForNewCustomer>>
type InboxCredential = {cookie: string} | {bearerToken: string}

afterAll(async () => {
  await pg.destroy()
})

const STAFF_VIEW = `query SupportStaffView($id: ID!) { viewer { supportThread(id: $id) { members { userId isStaff email orgRole } lastMessage { plaintextContent isInternal } } } }`

test('a superuser sees each person’s email and role in the org, and a customer sees neither', async () => {
  const {customer, staff, threadId} = await seedForNewCustomer()
  const variables = {id: SupportThreadId.join(threadId)}
  const asStaff = await sendPublic({query: STAFF_VIEW, variables, cookie: superUserCookie(staff)})
  expect(asStaff.errors).toBeUndefined()
  expect(asStaff.data.viewer.supportThread.members).toEqual([
    {userId: customer.userId, isStaff: false, email: customer.email, orgRole: 'BILLING_LEADER'},
    {userId: staff.userId, isStaff: true, email: staff.email, orgRole: null}
  ])
  const asCustomer = await sendPublic({query: STAFF_VIEW, variables, cookie: customer.cookie})
  expect(asCustomer.errors).toBeUndefined()
  expect(asCustomer.data.viewer.supportThread.members).toEqual([
    {userId: customer.userId, isStaff: false, email: null, orgRole: null},
    {userId: null, isStaff: true, email: null, orgRole: null}
  ])
})

test('lastMessage is the latest message that is not an internal note, for staff and customers alike', async () => {
  const {customer, staff, threadId} = await seedForNewCustomer()
  for (const cookie of [customer.cookie, superUserCookie(staff)]) {
    const res = await sendPublic({
      query: STAFF_VIEW,
      variables: {id: SupportThreadId.join(threadId)},
      cookie
    })
    expect(res.errors).toBeUndefined()
    expect(res.data.viewer.supportThread.lastMessage).toEqual({
      plaintextContent: STAFF_REPLY_TEXT,
      isInternal: false
    })
  }
})

test('a superuser lists the threads of an org they are not in, with counts', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const superUser = await signUp()
  const res = await sendPublic({
    query: INBOX,
    variables: {filter: 'open', search: customer.orgId, first: 10},
    cookie: superUserCookie(superUser)
  })
  expect(res.errors).toBeUndefined()
  expect(res.data.viewer.supportInbox).toMatchObject({
    openCount: expect.any(Number),
    waitingOnUsCount: expect.any(Number)
  })
  expect(res.data.viewer.supportInbox.threads.edges.map(({node}: InboxEdge) => node)).toEqual([
    {
      id: SupportThreadId.join(threadId),
      subject: CUSTOMER_TEXT,
      status: 'open',
      lastMessage: {author: {isStaff: true}}
    }
  ])
  expect(res.data.viewer.supportInbox.threads.pageInfo.hasNextPage).toBe(false)
})

test('a thread leaves waiting on us once staff reply, and shows under resolved once resolved', async () => {
  const [customer, superUser, staffer] = await Promise.all([signUp(), signUp(), signUp()])
  const createResult = await sendPublic({
    query: CREATE,
    variables: {orgId: customer.orgId, content: doc(CUSTOMER_TEXT)},
    cookie: customer.cookie
  })
  expect(createResult.errors).toBeUndefined()
  const threadId: string = createResult.data.createSupportThread.thread.id
  const dbThreadId = SupportThreadId.split(threadId)!
  await pg
    .insertInto('SupportThreadMember')
    .values({threadId: dbThreadId, userId: staffer.userId, isStaff: true})
    .execute()
  const listedThreads = (res: InboxResponse): InboxThread[] =>
    res.data.viewer.supportInbox.threads.edges.map(({node}: InboxEdge) => node)
  const inbox = (filter: string) =>
    sendPublic({
      query: INBOX,
      variables: {filter, search: customer.orgId, first: 10},
      cookie: superUserCookie(superUser)
    })
  const waitingThreadsBefore = listedThreads(await inbox('waitingOnUs'))
  expect(waitingThreadsBefore.map(({id}) => id)).toEqual([threadId])
  expect(waitingThreadsBefore.every(({lastMessage}) => !lastMessage.author?.isStaff)).toBe(true)
  await pg.transaction().execute((trx) =>
    insertSupportMessage(trx, {
      threadId: dbThreadId,
      authorId: staffer.userId,
      isStaffAuthor: true,
      isInternal: false,
      ...parseSupportMessageContent(doc(STAFF_REPLY_TEXT))
    })
  )
  expect(listedThreads(await inbox('waitingOnUs'))).toEqual([])
  await pg
    .updateTable('SupportThread')
    .set({status: 'resolved', resolvedAt: new Date(), resolvedBy: staffer.userId})
    .where('id', '=', dbThreadId)
    .execute()
  expect(listedThreads(await inbox('resolved')).map(({id}) => id)).toEqual([threadId])
})

test('a search of %_\\, a NUL and 300 characters answers without errors', async () => {
  const superUser = await signUp()
  const res = await sendPublic({
    query: INBOX,
    variables: {filter: 'open', search: `%_\\${'\u0000'}${'x'.repeat(300)}`, first: 10},
    cookie: superUserCookie(superUser)
  })
  expect(res.errors).toBeUndefined()
  expect(res.data.viewer.supportInbox.threads.edges).toEqual([])
})

test('the second page starts after the first', async () => {
  const [customer, superUser] = await Promise.all([signUp(), signUp()])
  for (const text of ['Where did my retro go?', 'Can we pay by invoice?', 'How do I add a team?']) {
    const createResult = await sendPublic({
      query: CREATE,
      variables: {orgId: customer.orgId, content: doc(text)},
      cookie: customer.cookie
    })
    expect(createResult.errors).toBeUndefined()
  }
  const inbox = (after?: string) =>
    sendPublic({
      query: INBOX,
      variables: {filter: 'open', search: customer.orgId, first: 2, after},
      cookie: superUserCookie(superUser)
    })
  const pageOneRes = await inbox()
  const pageTwoRes = await inbox(pageOneRes.data.viewer.supportInbox.threads.pageInfo.endCursor)
  expect(pageOneRes.errors).toBeUndefined()
  expect(pageTwoRes.errors).toBeUndefined()
  const pageOne = pageOneRes.data.viewer.supportInbox.threads.edges.map(
    ({node}: InboxEdge) => node.id
  )
  const pageTwo = pageTwoRes.data.viewer.supportInbox.threads.edges.map(
    ({node}: InboxEdge) => node.id
  )
  expect(pageOneRes.data.viewer.supportInbox.threads.pageInfo.hasNextPage).toBe(true)
  expect([...pageOne, ...pageTwo]).toHaveLength(3)
  expect(new Set([...pageOne, ...pageTwo]).size).toBe(3)
})

test('pages skip and repeat no thread when threads share one millisecond', async () => {
  const {customer, staff, threadId} = await seedForNewCustomer()
  const moreThreads = await Promise.all(
    Array.from({length: 4}, () =>
      seedSupportThread({orgId: customer.orgId, customerId: customer.userId, staffId: staff.userId})
    )
  )
  const threadIds = [threadId, ...moreThreads.map((thread) => thread.threadId)]
  await pg
    .updateTable('SupportThread')
    .set({lastMessageAt: new Date('2026-11-30T09:05:00.123Z')})
    .where('id', 'in', threadIds)
    .execute()
  const superUser = await signUp()
  const inbox = async (after: string | null) => {
    const res = await sendPublic({
      query: INBOX,
      variables: {filter: 'open', search: customer.orgId, first: 2, after},
      cookie: superUserCookie(superUser)
    })
    expect(res.errors).toBeUndefined()
    return res.data.viewer.supportInbox.threads
  }
  const pageOne = await inbox(null)
  const pageTwo = await inbox(pageOne.pageInfo.endCursor)
  const pageThree = await inbox(pageTwo.pageInfo.endCursor)
  expect(pageThree.pageInfo.hasNextPage).toBe(false)
  expect(
    [pageOne, pageTwo, pageThree].flatMap(({edges}) => edges.map(({node}: InboxEdge) => node.id))
  ).toEqual([...threadIds].sort((a, b) => b - a).map((id) => SupportThreadId.join(id)))
})

const customerCredential = ({customer}: SeededCustomer): InboxCredential => ({
  cookie: customer.cookie
})
const impersonationCredential = ({customer, staff}: SeededCustomer): InboxCredential => ({
  cookie: impersonationCookie(customer, staff.userId)
})
const personalAccessTokenCredential = async ({
  customer
}: SeededCustomer): Promise<InboxCredential> => ({
  bearerToken: await createPatBearerToken(customer.cookie, ['USERS_READ'], allGrants)
})

test.each<[string, (seededCustomer: SeededCustomer) => InboxCredential | Promise<InboxCredential>]>(
  [
    ['a customer', customerCredential],
    ['an impersonation session', impersonationCredential],
    ['a personal access token', personalAccessTokenCredential]
  ]
)('%s gets no inbox, and the rest of the viewer still answers', async (_name, getCredential) => {
  const seededCustomer = await seedForNewCustomer()
  const res = await sendPublic({
    query: `query { viewer { id supportInbox { openCount } } }`,
    ...(await getCredential(seededCustomer))
  })
  expect(res.errors).toBeUndefined()
  expect(res.data.viewer).toEqual({id: seededCustomer.customer.userId, supportInbox: null})
})

test('a made-up cursor and a first outside 1 to 50 are refused', async () => {
  const superUser = await signUp()
  const inbox = (first: number, after?: string) =>
    sendPublic({
      query: INBOX,
      variables: {filter: 'open', first, after},
      cookie: superUserCookie(superUser)
    })
  const badCursor = await inbox(10, 'garbage')
  const beforeYearOne = await inbox(10, `-004714-01-01T00:00:00.000Z|${SupportThreadId.join(1)}`)
  const firstZeroResult = await inbox(0)
  const firstOverLimitResult = await inbox(51)
  expect(badCursor.errors?.[0]).toMatchObject({
    message: 'That cursor is not valid',
    extensions: {code: 'BAD_USER_INPUT'}
  })
  expect(beforeYearOne.errors?.[0]).toMatchObject({
    message: 'That cursor is not valid',
    extensions: {code: 'BAD_USER_INPUT'}
  })
  expect(firstZeroResult.errors?.[0]).toMatchObject({
    message: 'first must be from 1 to 50',
    extensions: {code: 'BAD_USER_INPUT'}
  })
  expect(firstOverLimitResult.errors?.[0]).toMatchObject({
    message: 'first must be from 1 to 50',
    extensions: {code: 'BAD_USER_INPUT'}
  })
})

const ORG_SEARCH = `query SupportOrgSearch($search: String!, $first: Int!) { viewer { supportOrganizations(search: $search, first: $first) { id name activeDomain approvedDomains tier billingLeaders { user { id } } } } }`

test('a superuser finds an org by name, domain or id, and each result carries all three', async () => {
  const customer = await signUp()
  const uid = generateUID().toLowerCase()
  await pg
    .updateTable('Organization')
    .set({name: `Northwind ${uid}`, activeDomain: `nw-${uid}.example.com`})
    .where('id', '=', customer.orgId)
    .execute()
  const superUser = await signUp()
  for (const term of [`northwind ${uid}`, `nw-${uid}.example.com`, customer.orgId]) {
    const res = await sendPublic({
      query: ORG_SEARCH,
      variables: {search: term, first: 8},
      cookie: superUserCookie(superUser)
    })
    expect(res.errors).toBeUndefined()
    expect(res.data.viewer.supportOrganizations).toEqual([
      expect.objectContaining({
        id: customer.orgId,
        name: `Northwind ${uid}`,
        activeDomain: `nw-${uid}.example.com`,
        tier: 'starter',
        billingLeaders: [{user: {id: customer.userId}}]
      })
    ])
  }
})

test.each<
  [string, (seededCustomer: SeededCustomer) => InboxCredential | Promise<InboxCredential>, string]
>([
  ['a customer', customerCredential, 'Not Parabol Admin'],
  ['an impersonation session', impersonationCredential, 'Not Parabol Admin'],
  [
    'a personal access token',
    personalAccessTokenCredential,
    'This kind of access token cannot do this'
  ]
])(
  '%s cannot search organizations, and the rest of the viewer still answers',
  async (_name, getCredential, message) => {
    const seededCustomer = await seedForNewCustomer()
    const res = await sendPublic({
      query: `query SupportOrgSearchWithViewer($search: String!, $first: Int!) { viewer { id supportOrganizations(search: $search, first: $first) { id } } }`,
      variables: {search: seededCustomer.customer.orgId, first: 8},
      ...(await getCredential(seededCustomer))
    })
    expect(res.data.viewer).toEqual({
      id: seededCustomer.customer.userId,
      supportOrganizations: null
    })
    expect(res.errors?.[0]).toMatchObject({message, extensions: {code: 'FORBIDDEN'}})
  }
)

test('a first outside 1 to 20 is refused', async () => {
  const superUser = await signUp()
  const searchOrgs = (first: number) =>
    sendPublic({
      query: ORG_SEARCH,
      variables: {search: 'acme', first},
      cookie: superUserCookie(superUser)
    })
  const firstZeroResult = await searchOrgs(0)
  const firstOverLimitResult = await searchOrgs(21)
  expect(firstZeroResult.errors?.[0]).toMatchObject({
    message: 'first must be from 1 to 20',
    extensions: {code: 'BAD_USER_INPUT'}
  })
  expect(firstOverLimitResult.errors?.[0]).toMatchObject({
    message: 'first must be from 1 to 20',
    extensions: {code: 'BAD_USER_INPUT'}
  })
})

test('an organization search of %_\\, a NUL and 300 characters answers without errors', async () => {
  const superUser = await signUp()
  const res = await sendPublic({
    query: ORG_SEARCH,
    variables: {search: `%_\\${'\u0000'}${'x'.repeat(300)}`, first: 8},
    cookie: superUserCookie(superUser)
  })
  expect(res.errors).toBeUndefined()
  expect(res.data.viewer.supportOrganizations).toEqual([])
})
