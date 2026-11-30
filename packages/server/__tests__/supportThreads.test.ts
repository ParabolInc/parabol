import type {GraphQLResolveInfo} from 'graphql'
import hash from 'object-hash'
import AuthToken from '../database/types/AuthToken'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import type {ShieldRule} from '../graphql/composeResolvers'
import permissions from '../graphql/public/permissions'
import getKysely from '../postgres/getKysely'
import doc from '../support/__tests__/doc'
import getSupportThreadSubject from '../support/getSupportThreadSubject'
import insertSupportMessage from '../support/insertSupportMessage'
import parseSupportMessageContent from '../support/parseSupportMessageContent'
import SupportMessageId from '../support/SupportMessageId'
import SupportThreadId from '../support/SupportThreadId'
import {InMemoryRateLimiter} from '../utils/rateLimiters/InMemoryRateLimiter'
import {
  acceptTeamInvitation,
  createPatBearerToken,
  type PersonalAccessTokenGrants,
  sendPublic,
  signUp,
  subscribeToNotifications,
  toAuthCookie
} from './common'

const pg = getKysely()
const originalSupportChatEnabled = process.env.SUPPORT_CHAT_ENABLED

afterAll(async () => {
  if (originalSupportChatEnabled === undefined) delete process.env.SUPPORT_CHAT_ENABLED
  else process.env.SUPPORT_CHAT_ENABLED = originalSupportChatEnabled
  await pg.destroy()
})

const SUPPORT_THREADS = `query SupportThreadsList { viewer { supportThreads { id subject status isStaffStarted unreadCount resolvedAt organization { id } startedBy { userId isStaff } members { userId isStaff } messages { plaintextContent isInternal source author { userId name isStaff } } } } }`
const SUPPORT_THREAD = `query SupportThreadOne($id: ID!) { viewer { supportThread(id: $id) { id members { userId isStaff } messages { plaintextContent isInternal author { userId } } } } }`

const CREATE = `mutation CreateSupportThread($orgId: ID!, $content: String!) { createSupportThread(orgId: $orgId, content: $content) { thread { id subject status unreadCount members { userId } messages { plaintextContent author { userId } } } user { id } } }`
const ADD = `mutation AddSupportMessage($threadId: ID!, $content: String!) { addSupportMessage(threadId: $threadId, content: $content) { thread { id status } message { id plaintextContent author { userId } } user { id } } }`
const ADD_AND_READ_THREAD = `mutation AddSupportMessageAndReadThread($threadId: ID!, $content: String!) { addSupportMessage(threadId: $threadId, content: $content) { thread { status resolvedAt resolvedBy { userId } unreadCount messages { plaintextContent isInternal } } } }`

const SET_STATUS = `mutation SetSupportThreadStatus($threadId: ID!, $status: SupportThreadStatusEnum!) { setSupportThreadStatus(threadId: $threadId, status: $status) { thread { status resolvedAt resolvedBy { userId } } user { id } } }`
const SET_STATUS_AS_AUTHOR = `mutation SetSupportThreadStatusAsAuthor($threadId: ID!, $status: SupportThreadStatusEnum!) { setSupportThreadStatus(threadId: $threadId, status: $status) { thread { status resolvedBy { userId isStaff picture } } } }`
const SEEN = `mutation SetSupportThreadSeen($threadId: ID!, $messageId: ID!) { setSupportThreadSeen(threadId: $threadId, messageId: $messageId) { thread { id unreadCount } user { id } } }`
const SUPPORT_THREAD_RESOLVER = `query SupportThreadResolver($id: ID!) { viewer { supportThread(id: $id) { status resolvedBy { userId isStaff picture } } } }`

const ADD_MEMBER = `mutation AddSupportThreadMember($threadId: ID!, $userId: ID!) { addSupportThreadMember(threadId: $threadId, userId: $userId) { thread { id members { userId } } user { id } } }`
const ADD_MEMBER_AND_READ_THREAD = `mutation AddSupportThreadMemberAndReadThread($threadId: ID!, $userId: ID!) { addSupportThreadMember(threadId: $threadId, userId: $userId) { thread { startedBy { userId picture isStaff } members { userId picture isStaff } messages { plaintextContent isInternal author { userId picture isStaff } } } } }`
const ADDED_SUBSCRIPTION = `subscription SupportMemberAddedSubscription { notificationSubscription { fieldName AddSupportThreadMemberPayload { thread { id lastMessageAt subject unreadCount } user { id } } } }`
const ADDED_THREAD_SUBSCRIPTION = `subscription SupportMemberAddedThreadSubscription { notificationSubscription { fieldName AddSupportThreadMemberPayload { thread { id unreadCount startedBy { userId picture isStaff } resolvedBy { userId } members { userId picture isStaff } messages { plaintextContent isInternal author { userId picture isStaff } } } user { id } } } }`
const ADD_TEAM = `mutation AddTeam($newTeam: NewTeamInput!, $invitees: [Email!]) { addTeam(newTeam: $newTeam, invitees: $invitees) { team { id } } }`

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

const joinOrg = async (customer: Awaited<ReturnType<typeof signUp>>) => {
  const teammate = await signUp()
  const created = await sendPublic({
    query: ADD_TEAM,
    variables: {
      newTeam: {name: `Support team ${Date.now()}`, orgId: customer.orgId, isPublic: false},
      invitees: [teammate.email]
    },
    cookie: customer.cookie
  })
  expect(created.errors).toBeUndefined()
  return acceptTeamInvitation(created.data.addTeam.team.id, teammate)
}

const getSocketToken = (cookie: string) => cookie.split('__Host-Http-authToken=')[1]!.split(';')[0]!

const waitForMemberAdded = async (
  waitFor: Awaited<ReturnType<typeof subscribeToNotifications>>['waitFor']
) => {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), 5000)
  })
  const message = await Promise.race([
    waitFor(
      ({type, payload}) =>
        type === 'next' &&
        payload?.data?.notificationSubscription?.fieldName === 'AddSupportThreadMemberPayload'
    ),
    timeout
  ])
  clearTimeout(timer)
  return message?.payload.data.notificationSubscription.AddSupportThreadMemberPayload ?? null
}

const countMemberRows = async (threadId: number, userId: string) => {
  const {count} = await pg
    .selectFrom('SupportThreadMember')
    .select((eb) => eb.fn.countAll().as('count'))
    .where('threadId', '=', threadId)
    .where('userId', '=', userId)
    .executeTakeFirstOrThrow()
  return Number(count)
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

const countThreadMessages = async (threadId: string) => {
  const {count} = await pg
    .selectFrom('SupportMessage')
    .select((eb) => eb.fn.countAll().as('count'))
    .where('threadId', '=', SupportThreadId.split(threadId)!)
    .executeTakeFirstOrThrow()
  return Number(count)
}

const countOrgThreads = async (orgId: string) => {
  const {count} = await pg
    .selectFrom('SupportThread')
    .select((eb) => eb.fn.countAll().as('count'))
    .where('orgId', '=', orgId)
    .executeTakeFirstOrThrow()
  return Number(count)
}

test('a customer starts a thread about their org and replies in it', async () => {
  const customer = await signUp()
  const created = await sendPublic({
    query: CREATE,
    variables: {
      orgId: customer.orgId,
      content: doc('Billing question', 'Can we pay by invoice?')
    },
    cookie: customer.cookie
  })
  expect(created.errors).toBeUndefined()
  expect(created.data.createSupportThread).toMatchObject({
    thread: {
      subject: 'Billing question',
      status: 'open',
      unreadCount: 0,
      members: [{userId: customer.userId}],
      messages: [
        {
          plaintextContent: 'Billing question\n\nCan we pay by invoice?',
          author: {userId: customer.userId}
        }
      ]
    },
    user: {id: customer.userId}
  })
  const added = await sendPublic({
    query: ADD,
    variables: {
      threadId: created.data.createSupportThread.thread.id,
      content: doc('Also, our VAT number changed')
    },
    cookie: customer.cookie
  })
  expect(added.errors).toBeUndefined()
  expect(added.data.addSupportMessage).toMatchObject({
    message: {
      plaintextContent: 'Also, our VAT number changed',
      author: {userId: customer.userId}
    },
    user: {id: customer.userId}
  })
})

test('starting a thread about an org the viewer is not in is refused and writes nothing', async () => {
  const [customer, outsider] = await Promise.all([signUp(), signUp()])
  const res = await sendPublic({
    query: CREATE,
    variables: {orgId: customer.orgId, content: doc('Not my org')},
    cookie: outsider.cookie
  })
  expect(res.errors?.[0]).toMatchObject({
    message: 'Viewer is not on Organization',
    extensions: {code: 'FORBIDDEN'}
  })
  expect(await countOrgThreads(customer.orgId)).toBe(0)
})

test('a replayed start and a replayed reply each write once', async () => {
  const customer = await signUp()
  const start = () =>
    sendPublic({
      query: CREATE,
      variables: {orgId: customer.orgId, content: doc('Started twice')},
      cookie: customer.cookie
    })
  const first = await start()
  const second = await start()
  expect(second.errors).toBeUndefined()
  expect(second.data.createSupportThread.thread.id).toBe(first.data.createSupportThread.thread.id)
  const threadId = first.data.createSupportThread.thread.id
  const replyOnce = () =>
    sendPublic({
      query: ADD,
      variables: {threadId, content: doc('Replied twice')},
      cookie: customer.cookie
    })
  const reply = await replyOnce()
  const replyAgain = await replyOnce()
  expect(replyAgain.errors).toBeUndefined()
  expect(replyAgain.data.addSupportMessage.message.id).toBe(reply.data.addSupportMessage.message.id)
  expect(await countOrgThreads(customer.orgId)).toBe(1)
  expect(await countThreadMessages(threadId)).toBe(2)
})

test('a start with the same text but different formatting makes a new thread, and an identical repeat does not', async () => {
  const customer = await signUp()
  const plainContent = doc('Same words')
  const boldContent = JSON.stringify({
    type: 'doc',
    content: [
      {type: 'paragraph', content: [{type: 'text', text: 'Same words', marks: [{type: 'bold'}]}]}
    ]
  })
  const start = (content: string) =>
    sendPublic({
      query: CREATE,
      variables: {orgId: customer.orgId, content},
      cookie: customer.cookie
    })
  const plainStart = await start(plainContent)
  const boldStart = await start(boldContent)
  const boldRepeat = await start(boldContent)
  expect(plainStart.errors).toBeUndefined()
  expect(boldStart.errors).toBeUndefined()
  expect(boldRepeat.errors).toBeUndefined()
  expect(boldStart.data.createSupportThread.thread.id).not.toBe(
    plainStart.data.createSupportThread.thread.id
  )
  expect(boldRepeat.data.createSupportThread.thread.id).toBe(
    boldStart.data.createSupportThread.thread.id
  )
  expect(await countOrgThreads(customer.orgId)).toBe(2)
  expect(await countThreadMessages(boldStart.data.createSupportThread.thread.id)).toBe(1)
})

test('two identical starts at once make one thread, and two identical replies at once make one message', async () => {
  const customer = await signUp()
  const start = () =>
    sendPublic({
      query: CREATE,
      variables: {orgId: customer.orgId, content: doc('Started twice at once')},
      cookie: customer.cookie
    })
  const [firstStart, secondStart] = await Promise.all([start(), start()])
  expect(firstStart.errors).toBeUndefined()
  expect(secondStart.errors).toBeUndefined()
  expect(secondStart.data.createSupportThread.thread.id).toBe(
    firstStart.data.createSupportThread.thread.id
  )
  const threadId = firstStart.data.createSupportThread.thread.id
  const reply = () =>
    sendPublic({
      query: ADD,
      variables: {threadId, content: doc('Replied twice at once')},
      cookie: customer.cookie
    })
  const [firstReply, secondReply] = await Promise.all([reply(), reply()])
  expect(firstReply.errors).toBeUndefined()
  expect(secondReply.errors).toBeUndefined()
  expect(secondReply.data.addSupportMessage.message.id).toBe(
    firstReply.data.addSupportMessage.message.id
  )
  expect(await countOrgThreads(customer.orgId)).toBe(1)
  expect(await countThreadMessages(threadId)).toBe(2)
})

test('a customer removed from the org loses the thread, and gets it back when re-added', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const id = SupportThreadId.join(threadId)
  const setRemovedAt = (removedAt: Date | null) =>
    pg
      .updateTable('OrganizationUser')
      .set({removedAt})
      .where('userId', '=', customer.userId)
      .where('orgId', '=', customer.orgId)
      .execute()

  await setRemovedAt(new Date())
  const list = await sendPublic({query: SUPPORT_THREADS, cookie: customer.cookie})
  const one = await sendPublic({query: SUPPORT_THREAD, variables: {id}, cookie: customer.cookie})
  const reply = await sendPublic({
    query: ADD,
    variables: {threadId: id, content: doc('Can anyone hear me?')},
    cookie: customer.cookie
  })
  expect(list.data.viewer.supportThreads).toEqual([])
  expect(one.data.viewer.supportThread).toBeNull()
  expect(reply.errors?.[0]).toMatchObject({
    message: 'Support thread not found',
    extensions: {code: 'NOT_FOUND'}
  })
  expect(await countThreadMessages(id)).toBe(3)

  await setRemovedAt(null)
  const listAgain = await sendPublic({query: SUPPORT_THREADS, cookie: customer.cookie})
  expect(listAgain.data.viewer.supportThreads.map(({id}: {id: string}) => id)).toEqual([id])
})

test('a reply to a thread the viewer is not in is refused and writes nothing', async () => {
  const {threadId} = await seedForNewCustomer()
  const stranger = await signUp()
  const id = SupportThreadId.join(threadId)
  const res = await sendPublic({
    query: ADD,
    variables: {threadId: id, content: doc('Hello from a stranger')},
    cookie: stranger.cookie
  })
  expect(res.errors?.[0]).toMatchObject({
    message: 'Support thread not found',
    extensions: {code: 'NOT_FOUND'}
  })
  expect(await countThreadMessages(id)).toBe(3)
})

test('an empty message is refused', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const id = SupportThreadId.join(threadId)
  const started = await sendPublic({
    query: CREATE,
    variables: {orgId: customer.orgId, content: doc('')},
    cookie: customer.cookie
  })
  const replied = await sendPublic({
    query: ADD,
    variables: {threadId: id, content: doc('')},
    cookie: customer.cookie
  })
  const refusal = {message: 'A message needs some text', extensions: {code: 'BAD_USER_INPUT'}}
  expect(started.errors?.[0]).toMatchObject(refusal)
  expect(replied.errors?.[0]).toMatchObject(refusal)
  expect(await countOrgThreads(customer.orgId)).toBe(1)
  expect(await countThreadMessages(id)).toBe(3)
})

test('a customer reply reopens a resolved thread, marks it seen, and never returns internal notes', async () => {
  const {customer, staff, threadId} = await seedForNewCustomer()
  await pg
    .updateTable('SupportThread')
    .set({status: 'resolved', resolvedAt: new Date(), resolvedBy: staff.userId})
    .where('id', '=', threadId)
    .execute()
  const res = await sendPublic({
    query: ADD_AND_READ_THREAD,
    variables: {threadId: SupportThreadId.join(threadId), content: doc('One more thing')},
    cookie: customer.cookie
  })
  expect(res.errors).toBeUndefined()
  expect(res.data.addSupportMessage.thread).toEqual({
    status: 'open',
    resolvedAt: null,
    resolvedBy: null,
    unreadCount: 0,
    messages: [
      {plaintextContent: CUSTOMER_TEXT, isInternal: false},
      {plaintextContent: 'Done. Your trial is extended to Dec 14.', isInternal: false},
      {plaintextContent: 'One more thing', isInternal: false}
    ]
  })
})

test('a reply from a staff member of the thread leaves a resolved thread resolved', async () => {
  const {staff, threadId} = await seedForNewCustomer()
  await pg
    .updateTable('SupportThread')
    .set({status: 'resolved', resolvedAt: new Date(), resolvedBy: staff.userId})
    .where('id', '=', threadId)
    .execute()
  const res = await sendPublic({
    query: ADD,
    variables: {threadId: SupportThreadId.join(threadId), content: doc('Anything else?')},
    cookie: staff.cookie
  })
  expect(res.errors).toBeUndefined()
  expect(res.data.addSupportMessage.thread.status).toBe('resolved')
})

const snapshotSupportThread = async ({threadId}: SeededSupportThread, customerId: string) => {
  const {orgId, status, resolvedAt, resolvedBy, lastMessageAt} = await pg
    .selectFrom('SupportThread')
    .select(['orgId', 'status', 'resolvedAt', 'resolvedBy', 'lastMessageAt'])
    .where('id', '=', threadId)
    .executeTakeFirstOrThrow()
  const [{count: threadsInOrg}, {count: members}, {count: messages}, {lastSeenAt}] =
    await Promise.all([
      pg
        .selectFrom('SupportThread')
        .select((eb) => eb.fn.countAll().as('count'))
        .where('orgId', '=', orgId)
        .executeTakeFirstOrThrow(),
      pg
        .selectFrom('SupportThreadMember')
        .select((eb) => eb.fn.countAll().as('count'))
        .where('threadId', '=', threadId)
        .executeTakeFirstOrThrow(),
      pg
        .selectFrom('SupportMessage')
        .select((eb) => eb.fn.countAll().as('count'))
        .where('threadId', '=', threadId)
        .executeTakeFirstOrThrow(),
      pg
        .selectFrom('SupportThreadMember')
        .select('lastSeenAt')
        .where('threadId', '=', threadId)
        .where('userId', '=', customerId)
        .executeTakeFirstOrThrow()
    ])
  return {
    threadsInOrg: Number(threadsInOrg),
    members: Number(members),
    messages: Number(messages),
    status,
    resolvedAt,
    resolvedBy,
    lastMessageAt,
    lastSeenAt
  }
}

type RefusalSetup = {
  customer: Awaited<ReturnType<typeof signUp>>
  seeded: SeededSupportThread
  credential: {cookie?: string; bearerToken?: string}
}

type WriteRefusal = {
  name: string
  credentials: 'impersonation' | 'personalAccessToken' | 'limitedPersonalAccessToken'
  run: (setup: RefusalSetup) => ReturnType<typeof sendPublic>
}

const writeRefusals: WriteRefusal[] = [
  {
    name: 'createSupportThread from an impersonation session is refused',
    credentials: 'impersonation',
    run: ({customer, credential}) =>
      sendPublic({
        query: CREATE,
        variables: {orgId: customer.orgId, content: doc('Started while impersonating')},
        ...credential
      })
  },
  {
    name: 'createSupportThread from a token with every grant is refused',
    credentials: 'personalAccessToken',
    run: ({customer, credential}) =>
      sendPublic({
        query: CREATE,
        variables: {orgId: customer.orgId, content: doc('Started with a token')},
        ...credential
      })
  },
  {
    name: 'createSupportThread from a token limited to the org is refused',
    credentials: 'limitedPersonalAccessToken',
    run: ({customer, credential}) =>
      sendPublic({
        query: CREATE,
        variables: {orgId: customer.orgId, content: doc('Started with a limited token')},
        ...credential
      })
  },
  {
    name: 'addSupportMessage from an impersonation session is refused',
    credentials: 'impersonation',
    run: ({seeded, credential}) =>
      sendPublic({
        query: ADD,
        variables: {
          threadId: SupportThreadId.join(seeded.threadId),
          content: doc('Replied while impersonating')
        },
        ...credential
      })
  },
  {
    name: 'addSupportMessage from a token with every grant is refused',
    credentials: 'personalAccessToken',
    run: ({seeded, credential}) =>
      sendPublic({
        query: ADD,
        variables: {
          threadId: SupportThreadId.join(seeded.threadId),
          content: doc('Replied with a token')
        },
        ...credential
      })
  },
  {
    name: 'setSupportThreadStatus from an impersonation session is refused',
    credentials: 'impersonation',
    run: ({seeded, credential}) =>
      sendPublic({
        query: SET_STATUS,
        variables: {threadId: SupportThreadId.join(seeded.threadId), status: 'resolved'},
        ...credential
      })
  },
  {
    name: 'setSupportThreadStatus from a token with every grant is refused',
    credentials: 'personalAccessToken',
    run: ({seeded, credential}) =>
      sendPublic({
        query: SET_STATUS,
        variables: {threadId: SupportThreadId.join(seeded.threadId), status: 'resolved'},
        ...credential
      })
  },
  {
    name: 'addSupportThreadMember from an impersonation session is refused',
    credentials: 'impersonation',
    run: async ({customer, seeded, credential}) => {
      const teammate = await joinOrg(customer)
      return sendPublic({
        query: ADD_MEMBER,
        variables: {threadId: SupportThreadId.join(seeded.threadId), userId: teammate.userId},
        ...credential
      })
    }
  },
  {
    name: 'addSupportThreadMember from a token with every grant is refused',
    credentials: 'personalAccessToken',
    run: async ({customer, seeded, credential}) => {
      const teammate = await joinOrg(customer)
      return sendPublic({
        query: ADD_MEMBER,
        variables: {threadId: SupportThreadId.join(seeded.threadId), userId: teammate.userId},
        ...credential
      })
    }
  },
  {
    name: 'setSupportThreadSeen from an impersonation session is refused',
    credentials: 'impersonation',
    run: ({seeded, credential}) =>
      sendPublic({
        query: SEEN,
        variables: {
          threadId: SupportThreadId.join(seeded.threadId),
          messageId: SupportMessageId.join(seeded.staffReplyId)
        },
        ...credential
      })
  },
  {
    name: 'setSupportThreadSeen from a token with every grant is refused',
    credentials: 'personalAccessToken',
    run: ({seeded, credential}) =>
      sendPublic({
        query: SEEN,
        variables: {
          threadId: SupportThreadId.join(seeded.threadId),
          messageId: SupportMessageId.join(seeded.staffReplyId)
        },
        ...credential
      })
  }
]

const credentialBuilders: Record<
  WriteRefusal['credentials'],
  (customer: RefusalSetup['customer'], staffId: string) => Promise<RefusalSetup['credential']>
> = {
  impersonation: async (customer, staffId) => ({cookie: impersonationCookie(customer, staffId)}),
  personalAccessToken: async (customer) => ({
    bearerToken: await createPatBearerToken(
      customer.cookie,
      ['USERS_READ', 'USERS_WRITE'],
      allGrants
    )
  }),
  limitedPersonalAccessToken: async (customer) => ({
    bearerToken: await createPatBearerToken(customer.cookie, ['USERS_READ', 'USERS_WRITE'], {
      ...allGrants,
      grantedOrgIds: [customer.orgId]
    })
  })
}

const refusalsByCredentials: Record<WriteRefusal['credentials'], object> = {
  impersonation: {
    message: 'An impersonation session cannot do this',
    extensions: {code: 'FORBIDDEN'}
  },
  personalAccessToken: {
    message: 'This kind of access token cannot do this',
    extensions: {code: 'FORBIDDEN'}
  },
  limitedPersonalAccessToken: {
    message: 'This kind of access token cannot do this',
    extensions: {code: 'FORBIDDEN'}
  }
}

test.each(writeRefusals)('$name', async ({credentials, run}) => {
  const {customer, staff, ...seeded} = await seedForNewCustomer()
  const credential = await credentialBuilders[credentials](customer, staff.userId)
  const before = await snapshotSupportThread(seeded, customer.userId)
  const res = await run({customer, seeded, credential})
  expect(res.errors?.[0]).toMatchObject(refusalsByCredentials[credentials])
  expect(await snapshotSupportThread(seeded, customer.userId)).toEqual(before)
})

const getSupportThreadStatus = async (threadId: number) =>
  pg
    .selectFrom('SupportThread')
    .select(['status', 'resolvedAt', 'resolvedBy'])
    .where('id', '=', threadId)
    .executeTakeFirstOrThrow()

const getLastSeenAt = async (threadId: number, userId: string) => {
  const {lastSeenAt} = await pg
    .selectFrom('SupportThreadMember')
    .select('lastSeenAt')
    .where('threadId', '=', threadId)
    .where('userId', '=', userId)
    .executeTakeFirstOrThrow()
  return lastSeenAt
}

const getMessageCreatedAt = async (messageId: number) => {
  const {createdAt} = await pg
    .selectFrom('SupportMessage')
    .select('createdAt')
    .where('id', '=', messageId)
    .executeTakeFirstOrThrow()
  return createdAt
}

test('resolving records who and when, a second resolve keeps the first, and a customer reply reopens', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const id = SupportThreadId.join(threadId)
  const resolve = () =>
    sendPublic({
      query: SET_STATUS,
      variables: {threadId: id, status: 'resolved'},
      cookie: customer.cookie
    })
  const firstResolve = await resolve()
  const secondResolve = await resolve()
  expect(firstResolve.errors).toBeUndefined()
  expect(secondResolve.errors).toBeUndefined()
  expect(firstResolve.data.setSupportThreadStatus).toMatchObject({
    thread: {status: 'resolved', resolvedBy: {userId: customer.userId}},
    user: {id: customer.userId}
  })
  expect(firstResolve.data.setSupportThreadStatus.thread.resolvedAt).toEqual(expect.any(String))
  expect(secondResolve.data.setSupportThreadStatus.thread.resolvedAt).toBe(
    firstResolve.data.setSupportThreadStatus.thread.resolvedAt
  )
  expect(await getSupportThreadStatus(threadId)).toMatchObject({
    status: 'resolved',
    resolvedBy: customer.userId
  })
  const reply = await sendPublic({
    query: ADD,
    variables: {threadId: id, content: doc('Actually, one more question')},
    cookie: customer.cookie
  })
  expect(reply.errors).toBeUndefined()
  expect(reply.data.addSupportMessage.thread.status).toBe('open')
})

test('opening a resolved thread clears who and when, and opening it again changes nothing', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const id = SupportThreadId.join(threadId)
  const setStatus = (status: 'open' | 'resolved') =>
    sendPublic({query: SET_STATUS, variables: {threadId: id, status}, cookie: customer.cookie})
  const expectedOpen = {thread: {status: 'open', resolvedAt: null, resolvedBy: null}}

  const openWhileOpen = await setStatus('open')
  expect(openWhileOpen.errors).toBeUndefined()
  expect(openWhileOpen.data.setSupportThreadStatus).toMatchObject(expectedOpen)

  await setStatus('resolved')
  const opened = await setStatus('open')
  const openedAgain = await setStatus('open')
  expect(opened.data.setSupportThreadStatus).toMatchObject(expectedOpen)
  expect(openedAgain.data.setSupportThreadStatus).toMatchObject(expectedOpen)
  expect(await getSupportThreadStatus(threadId)).toEqual({
    status: 'open',
    resolvedAt: null,
    resolvedBy: null
  })
})

test('a staff member resolving shows the customer Parabol Support, never the staff id or picture', async () => {
  const {customer, staff, threadId} = await seedForNewCustomer()
  const staffPicture = `https://example.com/User/${staff.userId}/picture/avatar.png`
  await pg.updateTable('User').set({picture: staffPicture}).where('id', '=', staff.userId).execute()
  const id = SupportThreadId.join(threadId)
  const resolved = await sendPublic({
    query: SET_STATUS_AS_AUTHOR,
    variables: {threadId: id, status: 'resolved'},
    cookie: staff.cookie
  })
  const customerView = await sendPublic({
    query: SUPPORT_THREAD_RESOLVER,
    variables: {id},
    cookie: customer.cookie
  })
  expect(resolved.errors).toBeUndefined()
  expect(customerView.errors).toBeUndefined()
  const expectedResolvedBy = {
    userId: null,
    isStaff: true,
    picture: expect.stringMatching(/mark-color@3x\.png$/)
  }
  expect(resolved.data.setSupportThreadStatus.thread).toEqual({
    status: 'resolved',
    resolvedBy: expectedResolvedBy
  })
  expect(customerView.data.viewer.supportThread).toEqual({
    status: 'resolved',
    resolvedBy: expectedResolvedBy
  })
  expect((await getSupportThreadStatus(threadId)).resolvedBy).toBe(staff.userId)
})

test('seen moves to the message the viewer saw and never back', async () => {
  const {customer, threadId, staffReplyId, customerMessageId} = await seedForNewCustomer()
  const id = SupportThreadId.join(threadId)
  const markSeen = (messageId: number) =>
    sendPublic({
      query: SEEN,
      variables: {threadId: id, messageId: SupportMessageId.join(messageId)},
      cookie: customer.cookie
    })
  const staffReplyCreatedAt = await getMessageCreatedAt(staffReplyId)
  const seenBefore = await getLastSeenAt(threadId, customer.userId)
  expect(seenBefore!.getTime()).toBeLessThan(staffReplyCreatedAt.getTime())

  const seen = await markSeen(staffReplyId)
  expect(seen.errors).toBeUndefined()
  expect(seen.data.setSupportThreadSeen).toMatchObject({
    thread: {id, unreadCount: 0},
    user: {id: customer.userId}
  })
  expect(await getLastSeenAt(threadId, customer.userId)).toEqual(staffReplyCreatedAt)

  const seenOlder = await markSeen(customerMessageId)
  expect(seenOlder.errors).toBeUndefined()
  expect(seenOlder.data.setSupportThreadSeen.thread.unreadCount).toBe(0)
  expect(await getLastSeenAt(threadId, customer.userId)).toEqual(staffReplyCreatedAt)
})

test('seen with a message from another thread, an internal note, or a guessed id is refused', async () => {
  const {customer, staff, threadId, internalNoteId} = await seedForNewCustomer()
  const otherSeeded = await seedSupportThread({
    orgId: customer.orgId,
    customerId: customer.userId,
    staffId: staff.userId
  })
  const id = SupportThreadId.join(threadId)
  const seen = (messageId: string) =>
    sendPublic({query: SEEN, variables: {threadId: id, messageId}, cookie: customer.cookie})
  const lastSeenAtBefore = await getLastSeenAt(threadId, customer.userId)

  const otherThread = await seen(SupportMessageId.join(otherSeeded.staffReplyId))
  const internalNote = await seen(SupportMessageId.join(internalNoteId))
  const guessedMessage = await seen(SupportMessageId.join(otherSeeded.internalNoteId + 100000))
  const garbledMessage = await seen('supportMessage:zzz')

  const notFound = {message: 'Support message not found', extensions: {code: 'NOT_FOUND'}}
  expect(otherThread.errors?.[0]).toMatchObject(notFound)
  expect(internalNote.errors?.[0]).toMatchObject(notFound)
  expect(guessedMessage.errors?.[0]).toMatchObject(notFound)
  expect(garbledMessage.errors?.[0]).toMatchObject(notFound)
  expect(await getLastSeenAt(threadId, customer.userId)).toEqual(lastSeenAtBefore)
})

test('an internal note can be marked seen only in a superuser session', async () => {
  const {staff, threadId, internalNoteId} = await seedForNewCustomer()
  const variables = {
    threadId: SupportThreadId.join(threadId),
    messageId: SupportMessageId.join(internalNoteId)
  }
  await pg
    .updateTable('SupportThreadMember')
    .set({lastSeenAt: null})
    .where('threadId', '=', threadId)
    .where('userId', '=', staff.userId)
    .execute()

  const asStaffMember = await sendPublic({query: SEEN, variables, cookie: staff.cookie})
  expect(asStaffMember.errors?.[0]).toMatchObject({
    message: 'Support message not found',
    extensions: {code: 'NOT_FOUND'}
  })
  expect(await getLastSeenAt(threadId, staff.userId)).toBeNull()

  const asSuperUser = await sendPublic({query: SEEN, variables, cookie: superUserCookie(staff)})
  expect(asSuperUser.errors).toBeUndefined()
  expect(await getLastSeenAt(threadId, staff.userId)).toEqual(
    await getMessageCreatedAt(internalNoteId)
  )
})

type NonMemberCredential = (
  customer: RefusalSetup['customer']
) => Promise<RefusalSetup['credential']>

const nonMembers: [string, NonMemberCredential][] = [
  ['a stranger', async () => ({cookie: (await signUp()).cookie})],
  [
    'a customer who left the org',
    async (customer) => {
      await pg
        .updateTable('OrganizationUser')
        .set({removedAt: new Date()})
        .where('userId', '=', customer.userId)
        .where('orgId', '=', customer.orgId)
        .execute()
      return {cookie: customer.cookie}
    }
  ]
]

const memberOnlyWrites: [
  string,
  (seeded: SeededSupportThread, userId: string) => {query: string; variables: object}
][] = [
  [
    'addSupportThreadMember',
    (seeded, userId) => ({
      query: ADD_MEMBER,
      variables: {threadId: SupportThreadId.join(seeded.threadId), userId}
    })
  ],
  [
    'setSupportThreadStatus',
    (seeded) => ({
      query: SET_STATUS,
      variables: {threadId: SupportThreadId.join(seeded.threadId), status: 'resolved'}
    })
  ],
  [
    'setSupportThreadSeen',
    (seeded) => ({
      query: SEEN,
      variables: {
        threadId: SupportThreadId.join(seeded.threadId),
        messageId: SupportMessageId.join(seeded.staffReplyId)
      }
    })
  ]
]

describe.each(nonMembers)('%s', (_who, getCredential) => {
  test.each(memberOnlyWrites)(
    'cannot use %s, and nothing changes',
    async (_mutation, getRequest) => {
      const {customer, staff: _staff, ...seeded} = await seedForNewCustomer()
      const credential = await getCredential(customer)
      const before = await snapshotSupportThread(seeded, customer.userId)
      const res = await sendPublic({...getRequest(seeded, customer.userId), ...credential})
      expect(res.errors?.[0]).toMatchObject({
        message: 'Support thread not found',
        extensions: {code: 'NOT_FOUND'}
      })
      expect(await snapshotSupportThread(seeded, customer.userId)).toEqual(before)
    }
  )
})

test('a guessed thread id is refused by every mutation that takes one', async () => {
  const {customer, staffReplyId} = await seedForNewCustomer()
  const threadId = SupportThreadId.join(999999999)
  const status = await sendPublic({
    query: SET_STATUS,
    variables: {threadId, status: 'resolved'},
    cookie: customer.cookie
  })
  const seen = await sendPublic({
    query: SEEN,
    variables: {threadId, messageId: SupportMessageId.join(staffReplyId)},
    cookie: customer.cookie
  })
  const member = await sendPublic({
    query: ADD_MEMBER,
    variables: {threadId, userId: customer.userId},
    cookie: customer.cookie
  })
  const message = await sendPublic({
    query: ADD,
    variables: {threadId, content: doc('Replying to a thread I guessed')},
    cookie: customer.cookie
  })
  const notFound = {message: 'Support thread not found', extensions: {code: 'NOT_FOUND'}}
  expect(status.errors?.[0]).toMatchObject(notFound)
  expect(seen.errors?.[0]).toMatchObject(notFound)
  expect(member.errors?.[0]).toMatchObject(notFound)
  expect(message.errors?.[0]).toMatchObject(notFound)
})

test('a member adds a teammate, who hears about it live and can then open the thread', async () => {
  const customer = await signUp()
  const teammate = await joinOrg(customer)
  const created = await sendPublic({
    query: CREATE,
    variables: {
      orgId: customer.orgId,
      content: doc('Billing question', 'Can we pay by invoice?')
    },
    cookie: customer.cookie
  })
  expect(created.errors).toBeUndefined()
  const threadId: string = created.data.createSupportThread.thread.id
  const {socket, waitFor} = await subscribeToNotifications(
    getSocketToken(teammate.cookie),
    ADDED_SUBSCRIPTION
  )
  const added = await sendPublic({
    query: ADD_MEMBER,
    variables: {threadId, userId: teammate.userId},
    cookie: customer.cookie
  })
  const heard = await waitForMemberAdded(waitFor)
  socket.close()
  expect(added.errors).toBeUndefined()
  expect(
    added.data.addSupportThreadMember.thread.members
      .map(({userId}: {userId: string}) => userId)
      .sort()
  ).toEqual([customer.userId, teammate.userId].sort())
  expect(added.data.addSupportThreadMember.user).toEqual({id: customer.userId})
  expect(heard).toEqual({
    thread: {
      id: threadId,
      lastMessageAt: expect.any(String),
      subject: 'Billing question',
      unreadCount: 1
    },
    user: {id: teammate.userId}
  })
  const list = await sendPublic({query: SUPPORT_THREADS, cookie: teammate.cookie})
  expect(list.errors).toBeUndefined()
  expect(list.data.viewer.supportThreads.map(({id}: {id: string}) => id)).toEqual([threadId])
}, 30_000)

test('someone from another organization cannot be added', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const outsider = await signUp()
  const res = await sendPublic({
    query: ADD_MEMBER,
    variables: {threadId: SupportThreadId.join(threadId), userId: outsider.userId},
    cookie: customer.cookie
  })
  expect(res.errors?.[0]).toMatchObject({
    message: 'Only people in the thread’s organization can be added',
    extensions: {code: 'FORBIDDEN'}
  })
  expect(await countMemberRows(threadId, outsider.userId)).toBe(0)
})

test('someone who left the organization, and a guessed user id, cannot be added', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const teammate = await joinOrg(customer)
  await pg
    .updateTable('OrganizationUser')
    .set({removedAt: new Date()})
    .where('userId', '=', teammate.userId)
    .where('orgId', '=', customer.orgId)
    .execute()
  const add = (userId: string) =>
    sendPublic({
      query: ADD_MEMBER,
      variables: {threadId: SupportThreadId.join(threadId), userId},
      cookie: customer.cookie
    })
  const refusal = {
    message: 'Only people in the thread’s organization can be added',
    extensions: {code: 'FORBIDDEN'}
  }
  expect((await add(teammate.userId)).errors?.[0]).toMatchObject(refusal)
  expect((await add('local|doesNotExist')).errors?.[0]).toMatchObject(refusal)
  expect(await countMemberRows(threadId, teammate.userId)).toBe(0)
})

test('adding someone twice keeps one membership', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const teammate = await joinOrg(customer)
  const add = () =>
    sendPublic({
      query: ADD_MEMBER,
      variables: {threadId: SupportThreadId.join(threadId), userId: teammate.userId},
      cookie: customer.cookie
    })
  const first = await add()
  const second = await add()
  expect(first.errors).toBeUndefined()
  expect(second.errors).toBeUndefined()
  expect(await countMemberRows(threadId, teammate.userId)).toBe(1)
})

test('a member of a staff-started thread, who did not start it, adds a teammate', async () => {
  const [customer, staff] = await Promise.all([signUp(), signUp()])
  const teammate = await joinOrg(customer)
  const {id: threadId} = await pg
    .insertInto('SupportThread')
    .values({
      orgId: customer.orgId,
      subject: 'Your trial',
      isStaffStarted: true,
      startedBy: staff.userId
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('SupportThreadMember')
    .values([
      {threadId, userId: customer.userId, isStaff: false},
      {threadId, userId: staff.userId, isStaff: true}
    ])
    .execute()
  const res = await sendPublic({
    query: ADD_MEMBER,
    variables: {threadId: SupportThreadId.join(threadId), userId: teammate.userId},
    cookie: customer.cookie
  })
  expect(res.errors).toBeUndefined()
  const member = await pg
    .selectFrom('SupportThreadMember')
    .select('isStaff')
    .where('threadId', '=', threadId)
    .where('userId', '=', teammate.userId)
    .executeTakeFirstOrThrow()
  expect(member.isStaff).toBe(false)
})

test('a superuser can add someone without being in the thread', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const teammate = await joinOrg(customer)
  const superUser = await signUp()
  const res = await sendPublic({
    query: ADD_MEMBER,
    variables: {threadId: SupportThreadId.join(threadId), userId: teammate.userId},
    cookie: superUserCookie(superUser)
  })
  expect(res.errors).toBeUndefined()
  expect(await countMemberRows(threadId, teammate.userId)).toBe(1)
  expect(await countMemberRows(threadId, superUser.userId)).toBe(0)
})

test('someone outside the thread cannot add people to it', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const teammate = await joinOrg(customer)
  const stranger = await signUp()
  const res = await sendPublic({
    query: ADD_MEMBER,
    variables: {threadId: SupportThreadId.join(threadId), userId: teammate.userId},
    cookie: stranger.cookie
  })
  expect(res.errors?.[0]).toMatchObject({
    message: 'Support thread not found',
    extensions: {code: 'NOT_FOUND'}
  })
  expect(await countMemberRows(threadId, teammate.userId)).toBe(0)
})

test('adding is rate limited per person', async () => {
  process.env.SUPPORT_CHAT_ENABLED = 'true'
  const {customer, threadId} = await seedForNewCustomer()
  const rateLimiter = new InMemoryRateLimiter({scheduleGc: false})
  const rule = (permissions as unknown as Record<string, Record<string, ShieldRule>>).Mutation!
    .addSupportThreadMember!
  const attempt = async () => {
    const dataLoader = getNewDataLoader('supportThreads.test')
    const result = await rule.resolve(
      {},
      {threadId: SupportThreadId.join(threadId), userId: customer.userId},
      {
        authToken: new AuthToken({sub: customer.userId, tms: [customer.teamId]}),
        dataLoader,
        rateLimiter,
        ip: '127.0.0.1',
        _shield: {cache: {}}
      } as unknown as Parameters<ShieldRule['resolve']>[2],
      {
        fieldName: 'addSupportThreadMember',
        operation: {operation: 'mutation'}
      } as unknown as GraphQLResolveInfo,
      {hashFunction: hash} as unknown as Parameters<ShieldRule['resolve']>[4]
    )
    dataLoader.dispose()
    return result
  }
  const results = []
  for (let count = 0; count < 11; count++) results.push(await attempt())
  expect(results.slice(0, 10)).toEqual(Array(10).fill(true))
  expect(results[10]).toMatchObject({extensions: {code: 'TOO_MANY_REQUESTS'}})
})

test.each([
  ['a staff member of the thread', true],
  ['a superuser outside the thread', false]
])(
  '%s adds a customer, whose live event has no internal note and no staff identity',
  async (_who, isInThread) => {
    const {customer, staff, threadId} = await seedForNewCustomer()
    const staffPicture = `https://example.com/User/${staff.userId}/picture/avatar.png`
    await pg
      .updateTable('User')
      .set({picture: staffPicture})
      .where('id', '=', staff.userId)
      .execute()
    const teammate = await joinOrg(customer)
    const superUser = isInThread ? staff : await signUp()
    const id = SupportThreadId.join(threadId)
    const {socket, waitFor} = await subscribeToNotifications(
      getSocketToken(teammate.cookie),
      ADDED_THREAD_SUBSCRIPTION
    )
    const added = await sendPublic({
      query: ADD_MEMBER_AND_READ_THREAD,
      variables: {threadId: id, userId: teammate.userId},
      cookie: superUserCookie(superUser)
    })
    const heard = await waitForMemberAdded(waitFor)
    socket.close()

    expect(added.errors).toBeUndefined()
    expect(
      added.data.addSupportThreadMember.thread.messages.map(
        ({isInternal}: {isInternal: boolean}) => isInternal
      )
    ).toEqual([false, false, true])
    expect(added.data.addSupportThreadMember.thread.members).toContainEqual({
      userId: staff.userId,
      picture: staffPicture,
      isStaff: true
    })

    const parabolMark = {
      userId: null,
      picture: expect.stringMatching(/mark-color@3x\.png$/),
      isStaff: true
    }
    expect(heard).toMatchObject({
      thread: {id, unreadCount: 2, resolvedBy: null},
      user: {id: teammate.userId}
    })
    expect(
      heard.thread.messages.map(
        ({plaintextContent}: {plaintextContent: string}) => plaintextContent
      )
    ).toEqual([CUSTOMER_TEXT, 'Done. Your trial is extended to Dec 14.'])
    expect(heard.thread.messages.map(({isInternal}: {isInternal: boolean}) => isInternal)).toEqual([
      false,
      false
    ])
    expect(heard.thread.messages[1].author).toEqual(parabolMark)
    expect(heard.thread.members).toHaveLength(3)
    expect(heard.thread.members).toContainEqual(parabolMark)
    expect(heard.thread.members).toContainEqual({
      userId: teammate.userId,
      picture: expect.any(String),
      isStaff: false
    })
    const serialized = JSON.stringify(heard)
    expect(serialized).not.toContain(staff.userId)
    expect(serialized).not.toContain(staffPicture)
    expect(serialized).not.toContain('Trial extension approved')
  },
  30_000
)
