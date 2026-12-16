import getKysely from '../postgres/getKysely'
import {docOf, imageNode, supportAssetSrc, textParagraph} from '../support/__tests__/attachmentDoc'
import doc from '../support/__tests__/doc'
import {INTERNAL_NOTE_TEXT, STAFF_REPLY_TEXT} from '../support/__tests__/supportSeed'
import SupportMessageId from '../support/SupportMessageId'
import SupportThreadId from '../support/SupportThreadId'
import {sendPublic, signUp} from './common'
import {
  ADD,
  SET_STATUS,
  seedForNewCustomer,
  snapshotSupportThread,
  superUserCookie
} from './supportTestHelpers'

const pg = getKysely()

afterAll(async () => {
  await pg.destroy()
})

const UPDATE_MESSAGE = `mutation UpdateSupportMessage($messageId: ID!, $content: String!) { updateSupportMessage(messageId: $messageId, content: $content) { thread { id subject status } message { id plaintextContent isInternal editedAt } } }`
const READ_THREAD = `query ReadEditedSupportThread($id: ID!) { viewer { supportThread(id: $id) { unreadCount messages { id plaintextContent isInternal editedAt } } } }`
const START_AS_STAFF = `mutation StartSupportThreadAsStaff($orgId: ID!, $content: String!) { createSupportThread(orgId: $orgId, content: $content, isStaffStarted: true) { thread { id subject messages { id } } } }`
const ADD_REPLY = `mutation AddSupportReply($threadId: ID!, $content: String!) { addSupportMessage(threadId: $threadId, content: $content) { message { id } } }`
const ADD_WITH_ATTACHMENT = `mutation AddSupportMessageWithImage($threadId: ID!, $content: String!, $isInternal: Boolean) { addSupportMessage(threadId: $threadId, content: $content, isInternal: $isInternal) { message { id } } }`

type SeededCustomer = Awaited<ReturnType<typeof seedForNewCustomer>>

const getMessageRow = (messageCode: string) =>
  pg
    .selectFrom('SupportMessage')
    .select(['content', 'plaintextContent', 'createdAt', 'createdBy', 'editedAt'])
    .where('id', '=', SupportMessageId.split(messageCode)!)
    .executeTakeFirstOrThrow()

const update = (messageId: string, content: string, cookie: string) =>
  sendPublic({query: UPDATE_MESSAGE, variables: {messageId, content}, cookie})

const readCustomerThread = async (seeded: SeededCustomer) => {
  const readResult = await sendPublic({
    query: READ_THREAD,
    variables: {id: SupportThreadId.join(seeded.threadId)},
    cookie: seeded.customer.cookie
  })
  expect(readResult.errors).toBeUndefined()
  return readResult.data.viewer.supportThread as {
    unreadCount: number
    messages: {id: string; plaintextContent: string; isInternal: boolean; editedAt: string | null}[]
  }
}

const addStaffReply = async (seeded: SeededCustomer, text: string) => {
  const replyResult = await sendPublic({
    query: ADD_REPLY,
    variables: {threadId: SupportThreadId.join(seeded.threadId), content: doc(text)},
    cookie: superUserCookie(seeded.staff)
  })
  expect(replyResult.errors).toBeUndefined()
  return replyResult.data.addSupportMessage.message.id as string
}

test('staff edit their own reply: the text, plaintext and editedAt change, and the thread stays as it was', async () => {
  const seeded = await seedForNewCustomer()
  const {customer, staff} = seeded
  const threadId = SupportThreadId.join(seeded.threadId)
  const resolveResult = await sendPublic({
    query: SET_STATUS,
    variables: {threadId, status: 'resolved'},
    cookie: customer.cookie
  })
  expect(resolveResult.errors).toBeUndefined()
  const replyResult = await sendPublic({
    query: ADD,
    variables: {threadId, content: doc('Fixed the tpyo')},
    cookie: superUserCookie(staff)
  })
  expect(replyResult.errors).toBeUndefined()
  const messageId = replyResult.data.addSupportMessage.message.id as string
  const messageBefore = await getMessageRow(messageId)
  const threadBefore = await snapshotSupportThread(seeded, customer.userId)
  const customerViewBefore = await readCustomerThread(seeded)
  expect(threadBefore).toMatchObject({status: 'resolved', messages: 4})
  expect(customerViewBefore.unreadCount).toBeGreaterThan(0)

  const editResult = await update(messageId, doc('Fixed the typo'), superUserCookie(staff))
  expect(editResult.errors).toBeUndefined()
  expect(editResult.data.updateSupportMessage).toMatchObject({
    thread: {id: threadId, status: 'resolved'},
    message: {
      id: messageId,
      plaintextContent: 'Fixed the typo',
      isInternal: false,
      editedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/)
    }
  })

  const messageAfter = await getMessageRow(messageId)
  expect(messageAfter).toMatchObject({
    plaintextContent: 'Fixed the typo',
    createdAt: messageBefore.createdAt,
    createdBy: staff.userId
  })
  expect(messageAfter.content).not.toEqual(messageBefore.content)
  expect(messageAfter.editedAt).toBeInstanceOf(Date)
  expect(await snapshotSupportThread(seeded, customer.userId)).toEqual(threadBefore)
  const customerViewAfter = await readCustomerThread(seeded)
  expect(customerViewAfter.unreadCount).toBe(customerViewBefore.unreadCount)
  expect(customerViewAfter.messages.at(-1)).toMatchObject({
    id: messageId,
    plaintextContent: 'Fixed the typo',
    editedAt: expect.any(String)
  })
})

test('staff edit their own internal note, and the customer still cannot read it', async () => {
  const seeded = await seedForNewCustomer()
  const noteId = SupportMessageId.join(seeded.internalNoteId)
  const editResult = await update(
    noteId,
    doc('Trial extension approved by Sales for Acme, 21 days.'),
    superUserCookie(seeded.staff)
  )
  expect(editResult.errors).toBeUndefined()
  expect(editResult.data.updateSupportMessage.message).toMatchObject({
    id: noteId,
    isInternal: true,
    plaintextContent: 'Trial extension approved by Sales for Acme, 21 days.',
    editedAt: expect.any(String)
  })
  const customerView = await readCustomerThread(seeded)
  expect(customerView.messages.map(({isInternal}) => isInternal)).toEqual([false, false])
  expect(JSON.stringify(customerView)).not.toContain('21 days')
  expect(JSON.stringify(customerView)).not.toContain(INTERNAL_NOTE_TEXT)
})

test('an edit to the first message of a staff-started thread renames the thread', async () => {
  const [customer, staff] = await Promise.all([signUp(), signUp()])
  const startResult = await sendPublic({
    query: START_AS_STAFF,
    variables: {orgId: customer.orgId, content: doc('Billing question')},
    cookie: superUserCookie(staff)
  })
  expect(startResult.errors).toBeUndefined()
  const {id: threadId, subject, messages} = startResult.data.createSupportThread.thread
  expect(subject).toBe('Billing question')

  const editResult = await update(
    messages[0].id,
    doc('Billing question about March'),
    superUserCookie(staff)
  )
  expect(editResult.errors).toBeUndefined()
  expect(editResult.data.updateSupportMessage.thread).toMatchObject({
    id: threadId,
    subject: 'Billing question about March'
  })
  const {subject: storedSubject} = await pg
    .selectFrom('SupportThread')
    .select('subject')
    .where('id', '=', SupportThreadId.split(threadId)!)
    .executeTakeFirstOrThrow()
  expect(storedSubject).toBe('Billing question about March')
})

test('an edit to a later message leaves the subject alone', async () => {
  const [customer, staff] = await Promise.all([signUp(), signUp()])
  const startResult = await sendPublic({
    query: START_AS_STAFF,
    variables: {orgId: customer.orgId, content: doc('Billing question')},
    cookie: superUserCookie(staff)
  })
  expect(startResult.errors).toBeUndefined()
  const threadId = startResult.data.createSupportThread.thread.id as string
  const replyResult = await sendPublic({
    query: ADD_REPLY,
    variables: {threadId, content: doc('Following up on that')},
    cookie: superUserCookie(staff)
  })
  expect(replyResult.errors).toBeUndefined()

  const editResult = await update(
    replyResult.data.addSupportMessage.message.id,
    doc('Following up on March'),
    superUserCookie(staff)
  )
  expect(editResult.errors).toBeUndefined()
  expect(editResult.data.updateSupportMessage).toMatchObject({
    thread: {id: threadId, subject: 'Billing question'},
    message: {plaintextContent: 'Following up on March'}
  })
})

test('an edit that changes nothing leaves editedAt null', async () => {
  const seeded = await seedForNewCustomer()
  const replyId = SupportMessageId.join(seeded.staffReplyId)
  const rowBefore = await getMessageRow(replyId)
  const editResult = await update(replyId, doc(STAFF_REPLY_TEXT), superUserCookie(seeded.staff))
  expect(editResult.errors).toBeUndefined()
  expect(editResult.data.updateSupportMessage.message).toMatchObject({
    id: replyId,
    plaintextContent: STAFF_REPLY_TEXT,
    editedAt: null
  })
  expect(await getMessageRow(replyId)).toEqual(rowBefore)
})

test.each<
  [string, string, (seeded: SeededCustomer) => Promise<{messageId: string; cookie: string}>]
>([
  [
    'another staff member editing a reply',
    'You can only edit your own messages',
    async (seeded) => ({
      messageId: SupportMessageId.join(seeded.staffReplyId),
      cookie: superUserCookie(await signUp())
    })
  ],
  [
    'a customer editing their own message',
    'Not Parabol Admin',
    async (seeded) => ({
      messageId: SupportMessageId.join(seeded.customerMessageId),
      cookie: seeded.customer.cookie
    })
  ],
  [
    'a Parabol employee editing a message they wrote as a customer member',
    'You can only edit your own messages',
    async (seeded) => ({
      messageId: SupportMessageId.join(seeded.customerMessageId),
      cookie: superUserCookie(seeded.customer)
    })
  ]
])('%s is forbidden, and the message is unchanged', async (_callerName, message, getCaller) => {
  const seeded = await seedForNewCustomer()
  const {messageId, cookie} = await getCaller(seeded)
  const rowBefore = await getMessageRow(messageId)
  const threadBefore = await snapshotSupportThread(seeded, seeded.customer.userId)
  const editResult = await update(messageId, doc('Hijacked'), cookie)
  expect(editResult.errors?.[0]).toMatchObject({message, extensions: {code: 'FORBIDDEN'}})
  expect(await getMessageRow(messageId)).toEqual(rowBefore)
  expect(await snapshotSupportThread(seeded, seeded.customer.userId)).toEqual(threadBefore)
})

test('an empty edit is refused with BAD_USER_INPUT "A message needs some text or an attachment", and the message keeps its text', async () => {
  const seeded = await seedForNewCustomer()
  const replyId = SupportMessageId.join(seeded.staffReplyId)
  const rowBefore = await getMessageRow(replyId)
  const editResult = await update(replyId, doc(''), superUserCookie(seeded.staff))
  expect(editResult.errors?.[0]).toMatchObject({
    message: 'A message needs some text or an attachment',
    extensions: {code: 'BAD_USER_INPUT'}
  })
  expect(await getMessageRow(replyId)).toEqual(rowBefore)
  expect(rowBefore.plaintextContent).toBe(STAFF_REPLY_TEXT)
})

test.each([
  ['a made-up message id', SupportMessageId.join(999999999)],
  ['a thread id', SupportThreadId.join(1)],
  ['an id that does not parse', 'not-a-message']
])('%s is NOT_FOUND', async (_idName, messageId) => {
  const staff = await signUp()
  const editResult = await update(messageId, doc('Anyone there?'), superUserCookie(staff))
  expect(editResult.errors?.[0]).toMatchObject({
    message: 'Support message not found',
    extensions: {code: 'NOT_FOUND'}
  })
})

test('a new message has editedAt null', async () => {
  const seeded = await seedForNewCustomer()
  const messageId = await addStaffReply(seeded, 'Just a reply')
  const customerView = await readCustomerThread(seeded)
  expect(customerView.messages).toHaveLength(3)
  expect(customerView.messages.map(({editedAt}) => editedAt)).toEqual([null, null, null])
  expect(customerView.messages.at(-1)?.id).toBe(messageId)
  expect((await getMessageRow(messageId)).editedAt).toBeNull()
})

const imageSrc = (scope: 'Support' | 'SupportNote', threadId: number) =>
  supportAssetSrc(`/assets/${scope}/${SupportThreadId.toFolderCode(threadId)}/assets/a.avif`)

const addStaffMessageWithImage = async (
  seeded: SeededCustomer,
  text: string,
  src: string,
  isInternal: boolean
) => {
  const addResult = await sendPublic({
    query: ADD_WITH_ATTACHMENT,
    variables: {
      threadId: SupportThreadId.join(seeded.threadId),
      content: docOf(textParagraph(text), imageNode(src)),
      isInternal
    },
    cookie: superUserCookie(seeded.staff)
  })
  expect(addResult.errors).toBeUndefined()
  return addResult.data.addSupportMessage.message.id as string
}

test.each<[string, 'Support' | 'SupportNote', boolean]>([
  ['a reply keeps its image', 'Support', false],
  ['a note keeps its image', 'SupportNote', true]
])('an edit to %s', async (_messageName, scope, isInternal) => {
  const seeded = await seedForNewCustomer()
  const src = imageSrc(scope, seeded.threadId)
  const messageId = await addStaffMessageWithImage(seeded, 'See the chart', src, isInternal)
  const editResult = await update(
    messageId,
    docOf(textParagraph('See the March chart'), imageNode(src)),
    superUserCookie(seeded.staff)
  )
  expect(editResult.errors).toBeUndefined()
  expect(editResult.data.updateSupportMessage.message).toMatchObject({
    plaintextContent: 'See the March chart',
    editedAt: expect.any(String)
  })
  expect(JSON.stringify((await getMessageRow(messageId)).content)).toContain(src)
})

test('an edited reply cannot point at a note’s image, and the reply is unchanged', async () => {
  const seeded = await seedForNewCustomer()
  const messageId = await addStaffMessageWithImage(
    seeded,
    'See the chart',
    imageSrc('Support', seeded.threadId),
    false
  )
  const rowBefore = await getMessageRow(messageId)
  const editResult = await update(
    messageId,
    docOf(textParagraph('See the chart'), imageNode(imageSrc('SupportNote', seeded.threadId))),
    superUserCookie(seeded.staff)
  )
  expect(editResult.errors?.[0]).toMatchObject({
    message: 'This message has an attachment from somewhere else. Attach the file again.',
    extensions: {code: 'BAD_USER_INPUT'}
  })
  expect(await getMessageRow(messageId)).toEqual(rowBefore)
})

test('an edited reply cannot point at another thread’s image, and the reply is unchanged', async () => {
  const [seeded, otherSeeded] = await Promise.all([seedForNewCustomer(), seedForNewCustomer()])
  const messageId = await addStaffMessageWithImage(
    seeded,
    'See the chart',
    imageSrc('Support', seeded.threadId),
    false
  )
  const rowBefore = await getMessageRow(messageId)
  const editResult = await update(
    messageId,
    docOf(textParagraph('See the chart'), imageNode(imageSrc('Support', otherSeeded.threadId))),
    superUserCookie(seeded.staff)
  )
  expect(editResult.errors?.[0]).toMatchObject({
    message: 'This message has an attachment from somewhere else. Attach the file again.',
    extensions: {code: 'BAD_USER_INPUT'}
  })
  expect(await getMessageRow(messageId)).toEqual(rowBefore)
})
