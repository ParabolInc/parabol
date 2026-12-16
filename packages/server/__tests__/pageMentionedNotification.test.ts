import {readFileSync} from 'fs'
import path from 'path'
import getKysely from '../postgres/getKysely'
import {CipherId} from '../utils/CipherId'
import {createPage, sendIntranet, signUp} from './common'
import {insertNotifications, send, startTeamPrompt} from './notificationFixtures'
import {
  insertPageMention,
  PAGE_MENTION_HEADER_FIELDS,
  setUpPageMention
} from './pageMentionFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

const PAGE_MENTION_LISTS = `
  query PageMentionLists($scope: NotificationScopeInput) {
    viewer {
      notificationList(first: 10, scope: $scope) {
        edges {
          node {
            id
          }
        }
      }
      notifications(first: 10) {
        edges {
          node {
            id
          }
        }
      }
      history(first: 10) {
        edges {
          node {
            id
          }
        }
      }
    }
  }
`

const UNREAD_NOTIFICATION_COUNT = `
  query UnreadNotificationCount {
    viewer {
      unreadNotificationCount
    }
  }
`

const SEND_BATCH_NOTIFICATION_EMAILS = `
  mutation SendBatchNotificationEmails {
    sendBatchNotificationEmails
  }
`

const preferredNameOf = async (userId: string) =>
  (
    await getKysely()
      .selectFrom('User')
      .select('preferredName')
      .where('id', '=', userId)
      .executeTakeFirstOrThrow()
  ).preferredName

const idsOf = (connection: {edges: {node: {id: string}}[]}) =>
  connection.edges.map(({node}) => node.id)

test('a Page mention resolves with its Page and author', async () => {
  const {author, orgMate, pageId, dbPageId} = await setUpPageMention()
  const notificationId = await insertPageMention(orgMate.userId, dbPageId, author.userId)

  const {viewer} = await send(
    PAGE_MENTION_HEADER_FIELDS,
    {id: notificationId},
    {cookie: orgMate.cookie}
  )

  expect(viewer.notification).toMatchObject({
    __typename: 'NotifyPageMentioned',
    id: notificationId,
    type: 'PAGE_MENTIONED',
    page: {id: pageId},
    author: {id: author.userId, preferredName: await preferredNameOf(author.userId)}
  })
})

test('it has no raw Page or author id', () => {
  const schema = readFileSync(path.join(__dirname, '../graphql/public/schema.graphql'), 'utf8')

  const [pageMentionedType] = schema.match(/^type NotifyPageMentioned [^{]*\{[\s\S]*?^\}/m) ?? []

  expect(pageMentionedType).toContain('page: Page!')
  expect(pageMentionedType).toContain('author: User!')
  expect(pageMentionedType).not.toMatch(/^\s*pageId:/m)
  expect(pageMentionedType).not.toMatch(/^\s*authorId:/m)
})

test('it is in the Inbox list, the old list and History', async () => {
  const {author, orgMate, pageId, dbPageId} = await setUpPageMention()
  const notificationId = await insertPageMention(orgMate.userId, dbPageId, author.userId)

  const {viewer} = await send(
    PAGE_MENTION_LISTS,
    {scope: {pageIds: [pageId]}},
    {cookie: orgMate.cookie}
  )

  expect(idsOf(viewer.notificationList)).toEqual([notificationId])
  expect(idsOf(viewer.notifications)).toContain(notificationId)
  expect(idsOf(viewer.history)).toContain(notificationId)
})

test('the unread count includes it', async () => {
  const {author, orgMate, dbPageId} = await setUpPageMention()
  const unreadCountBefore = (await send(UNREAD_NOTIFICATION_COUNT, {}, {cookie: orgMate.cookie}))
    .viewer.unreadNotificationCount
  await insertPageMention(orgMate.userId, dbPageId, author.userId)

  const {viewer} = await send(UNREAD_NOTIFICATION_COUNT, {}, {cookie: orgMate.cookie})

  expect(viewer.unreadNotificationCount).toBe(unreadCountBefore + 1)
})

test('the digest skips someone whose only unread item is a Page mention', async () => {
  const {author, orgMate, dbPageId} = await setUpPageMention()
  await insertPageMention(orgMate.userId, dbPageId, author.userId)
  const control = await signUp()
  const controlMeetingId = await startTeamPrompt(control)
  await insertNotifications(control.userId, [
    {type: 'MEETING_STAGE_TIME_LIMIT_END', meetingId: controlMeetingId}
  ])

  const digest = await sendIntranet({query: SEND_BATCH_NOTIFICATION_EMAILS})

  expect(digest.errors).toBeUndefined()
  const digestEmails = digest.data.sendBatchNotificationEmails as string[]
  const emailsAmongTestUsers = digestEmails.filter((email) =>
    [orgMate.email, control.email].includes(email)
  )
  expect(emailsAmongTestUsers).toEqual([control.email])
})

test('a recipient without access still reads the title and author', async () => {
  const {author, orgMate} = await setUpPageMention()
  const pageWithoutTeam = await createPage(author.cookie)
  const [dbPageId] = CipherId.fromClient(pageWithoutTeam)
  await getKysely()
    .updateTable('Page')
    .set({title: 'Quarterly plan'})
    .where('id', '=', dbPageId)
    .execute()
  const notificationId = await insertPageMention(orgMate.userId, dbPageId, author.userId)

  const {viewer} = await send(
    PAGE_MENTION_HEADER_FIELDS,
    {id: notificationId},
    {cookie: orgMate.cookie}
  )

  expect(viewer.notification.page).toEqual({
    id: pageWithoutTeam,
    title: 'Quarterly plan',
    access: {viewer: null}
  })
  expect(viewer.notification.author.preferredName).toBe(await preferredNameOf(author.userId))
})
