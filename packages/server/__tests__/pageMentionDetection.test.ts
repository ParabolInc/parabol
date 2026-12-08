import {type Doc, XmlElement} from 'yjs'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {CipherId} from '../utils/CipherId'
import {
  applyOrganizationFeatureFlag,
  readPageContent,
  sendTipTap,
  signUp,
  subscribeToNotifications,
  waitUntil
} from './common'
import {
  joinNewTeam,
  send,
  type TestUser,
  tokenFor,
  waitForNotificationPayload
} from './notificationFixtures'
import {
  type PageNode,
  pageMentionRowsOf,
  pageUserMention,
  setUpPageMention,
  waitForPageMentionRows,
  writePageBlocks
} from './pageMentionFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

const SHARE_PAGE = `
  mutation SharePage($pageId: ID!, $subjectId: ID!, $role: PageRoleEnum) {
    updatePageAccess(pageId: $pageId, subjectType: user, subjectId: $subjectId, role: $role) {
      page {
        id
      }
    }
  }
`

const DUPLICATE_PAGE = `
  mutation DuplicatePage($pageId: ID!) {
    duplicatePage(pageId: $pageId) {
      page {
        id
      }
    }
  }
`

const ADDED_NOTIFICATION_SUBSCRIPTION = `
  subscription PageMentionAddedNotification {
    notificationSubscription {
      fieldName
      AddedNotification {
        addedNotification {
          __typename
        }
        user {
          id
          unreadNotificationCount
        }
      }
    }
  }
`

type AddedNotificationPayload = {
  addedNotification: {__typename: string}
  user: {id: string; unreadNotificationCount: number}
}

const setUpPageMentionDetection = async () => {
  const {author, orgMate, pageId, dbPageId} = await setUpPageMention()
  const [secondInvitee, thirdInvitee, plainOrgMate, outsider] = await Promise.all([
    signUp(),
    signUp(),
    signUp(),
    signUp()
  ])
  const {teammate: secondOrgMate} = await joinNewTeam(author, secondInvitee)
  const {teammate: thirdOrgMate} = await joinNewTeam(author, thirdInvitee)
  await getKysely()
    .insertInto('OrganizationUser')
    .values({id: generateUID(), orgId: plainOrgMate.orgId, userId: author.userId})
    .execute()
  await applyOrganizationFeatureFlag('Notifications', [author.orgId])
  await send(
    SHARE_PAGE,
    {pageId, subjectId: secondOrgMate.userId, role: 'editor'},
    {cookie: author.cookie}
  )
  return {author, orgMate, secondOrgMate, thirdOrgMate, plainOrgMate, outsider, pageId, dbPageId}
}

const mentionParagraph = (...mentioned: TestUser[]): PageNode => ({
  type: 'paragraph',
  content: mentioned.map(({userId}) => pageUserMention(userId, 'Teammate'))
})

const mentionParagraphElement = (mentioned: TestUser) => {
  const mention = new XmlElement('pageUserMention')
  mention.setAttribute('id', mentioned.userId)
  mention.setAttribute('label', 'Teammate')
  const paragraph = new XmlElement('paragraph')
  paragraph.insert(0, [mention])
  return paragraph
}

const pageJsonOf = (editor: TestUser, pageId: string) =>
  readPageContent({cookie: editor.cookie}, pageId, 'json')

const markPageMentionsRead = (userId: string, dbPageId: number) =>
  getKysely()
    .updateTable('Notification')
    .set({status: 'READ'})
    .where('userId', '=', userId)
    .where('type', '=', 'PAGE_MENTIONED')
    .where('pageId', '=', dbPageId)
    .execute()

test('mentioning an org-mate in a Page notifies them, credited to the editor', async () => {
  const {author, orgMate, plainOrgMate, outsider, pageId, dbPageId} =
    await setUpPageMentionDetection()

  await writePageBlocks(author, pageId, [mentionParagraph(orgMate, outsider, plainOrgMate, author)])

  const orgMateRows = await waitForPageMentionRows(orgMate.userId, dbPageId, 1)
  expect(orgMateRows).toMatchObject([
    {type: 'PAGE_MENTIONED', authorId: author.userId, status: 'UNREAD'}
  ])
  for (const unnotified of [outsider, plainOrgMate, author]) {
    expect(await pageMentionRowsOf(unnotified.userId, dbPageId)).toEqual([])
  }
})

test("the recipient's open tab hears about it at once", async () => {
  const {author, orgMate, pageId} = await setUpPageMentionDetection()
  const {socket, waitFor} = await subscribeToNotifications(
    await tokenFor(orgMate.userId),
    ADDED_NOTIFICATION_SUBSCRIPTION
  )

  await writePageBlocks(author, pageId, [mentionParagraph(orgMate)])

  const heardPayload = await waitForNotificationPayload<AddedNotificationPayload>(
    waitFor,
    'AddedNotification',
    ({addedNotification}) => addedNotification.__typename === 'NotifyPageMentioned'
  )
  expect(heardPayload).toEqual({
    addedNotification: {__typename: 'NotifyPageMentioned'},
    user: {id: orgMate.userId, unreadNotificationCount: 1}
  })
  socket.close()
})

test('saving the same mentions again notifies nobody twice', async () => {
  const {author, orgMate, secondOrgMate, pageId, dbPageId} = await setUpPageMentionDetection()
  await writePageBlocks(author, pageId, [mentionParagraph(orgMate)])
  expect(await waitForPageMentionRows(orgMate.userId, dbPageId, 1)).toHaveLength(1)
  await markPageMentionsRead(orgMate.userId, dbPageId)

  await writePageBlocks(author, pageId, [mentionParagraph(orgMate, secondOrgMate)])

  const secondOrgMateRows = await waitForPageMentionRows(secondOrgMate.userId, dbPageId, 1)
  expect(secondOrgMateRows).toHaveLength(1)
  expect(await pageMentionRowsOf(orgMate.userId, dbPageId)).toHaveLength(1)
})

test('a later mention of someone already mentioned notifies them again once the first is read', async () => {
  const {author, orgMate, secondOrgMate, pageId, dbPageId} = await setUpPageMentionDetection()
  await writePageBlocks(author, pageId, [mentionParagraph(orgMate)])
  expect(await waitForPageMentionRows(orgMate.userId, dbPageId, 1)).toHaveLength(1)
  await markPageMentionsRead(orgMate.userId, dbPageId)

  await writePageBlocks(author, pageId, [mentionParagraph(orgMate, orgMate)])

  expect(await waitForPageMentionRows(orgMate.userId, dbPageId, 2)).toHaveLength(2)

  await writePageBlocks(author, pageId, [
    mentionParagraph(orgMate, orgMate, orgMate, secondOrgMate)
  ])

  expect(await waitForPageMentionRows(secondOrgMate.userId, dbPageId, 1)).toHaveLength(1)
  expect(await pageMentionRowsOf(orgMate.userId, dbPageId)).toHaveLength(2)
})

test("an edit over the Page's live connection is credited to that editor", async () => {
  const {author, secondOrgMate, pageId, dbPageId} = await setUpPageMentionDetection()

  await sendTipTap({cookie: author.cookie, pageId}, async (document: Doc) => {
    document.getXmlFragment('default').push([mentionParagraphElement(secondOrgMate)])
    await waitUntil(
      async () => (await pageJsonOf(author, pageId))?.includes(secondOrgMate.userId) ?? false
    )
  })

  const secondOrgMateRows = await waitForPageMentionRows(secondOrgMate.userId, dbPageId, 1)
  expect(secondOrgMateRows).toMatchObject([{authorId: author.userId}])
})

test('two editors in one save are each credited', async () => {
  const {author, orgMate, secondOrgMate, thirdOrgMate, pageId, dbPageId} =
    await setUpPageMentionDetection()

  await sendTipTap({cookie: secondOrgMate.cookie, pageId}, async (document: Doc) => {
    document.getXmlFragment('default').push([mentionParagraphElement(orgMate)])
    await waitUntil(
      async () => (await pageJsonOf(secondOrgMate, pageId))?.includes(orgMate.userId) ?? false
    )

    await writePageBlocks(author, pageId, [
      mentionParagraph(orgMate),
      mentionParagraph(thirdOrgMate)
    ])
  })

  const orgMateRows = await waitForPageMentionRows(orgMate.userId, dbPageId, 1)
  const thirdOrgMateRows = await waitForPageMentionRows(thirdOrgMate.userId, dbPageId, 1)
  expect(orgMateRows).toMatchObject([{authorId: secondOrgMate.userId}])
  expect(thirdOrgMateRows).toMatchObject([{authorId: author.userId}])
})

test('duplicating a Page notifies nobody already mentioned in it', async () => {
  const {author, orgMate, secondOrgMate, pageId, dbPageId} = await setUpPageMentionDetection()
  await writePageBlocks(author, pageId, [mentionParagraph(orgMate)])
  expect(await waitForPageMentionRows(orgMate.userId, dbPageId, 1)).toHaveLength(1)
  const {duplicatePage} = await send(DUPLICATE_PAGE, {pageId}, {cookie: author.cookie})
  const copyPageId = duplicatePage.page.id as string
  const [dbCopyPageId] = CipherId.fromClient(copyPageId)

  await writePageBlocks(author, copyPageId, [mentionParagraph(orgMate, secondOrgMate)])

  const secondOrgMateRows = await waitForPageMentionRows(secondOrgMate.userId, dbCopyPageId, 1)
  expect(secondOrgMateRows).toHaveLength(1)
  expect(await pageMentionRowsOf(orgMate.userId, dbCopyPageId)).toEqual([])
  expect(await pageMentionRowsOf(orgMate.userId, dbPageId)).toHaveLength(1)
})
