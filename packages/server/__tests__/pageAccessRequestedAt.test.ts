import ms from 'ms'
import PAGE_ACCESS_REQUEST_DAYS from '../../client/shared/pageAccessRequestDays'
import getKysely from '../postgres/getKysely'
import {CipherId} from '../utils/CipherId'
import {createPage, sendPublic, signUp} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {send, type TestUser} from './notificationFixtures'
import {insertPageMention, setUpPageMention} from './pageMentionFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

const REQUESTED_AT_PATH = ['viewer', 'notification', 'page', 'viewerAccessRequestedAt']

const READ_REQUESTED_AT = `
  query PageAccessRequestedAt($id: ID!) {
    viewer {
      notification(id: $id) {
        __typename
        ... on NotifyPageMentioned {
          page {
            id
            viewerAccessRequestedAt
          }
        }
      }
    }
  }
`

const REQUEST_PAGE_ACCESS = `
  mutation RequestPageAccess($pageId: ID!, $reason: String!) {
    requestPageAccess(pageId: $pageId, reason: $reason, role: viewer)
  }
`

const READ_PENDING_REASONS = `
  query PendingReasons($pageId: ID!) {
    public {
      page(pageId: $pageId) {
        access {
          pendingRequests {
            reason
          }
        }
      }
    }
  }
`

const setUpUnopenablePageMention = async () => {
  const {author, orgMate} = await setUpPageMention()
  const pageId = await createPage(author.cookie)
  const [dbPageId] = CipherId.fromClient(pageId)
  const notificationId = await insertPageMention(orgMate.userId, dbPageId, author.userId)
  return {author, orgMate, pageId, dbPageId, notificationId}
}

const requestAccess = (requester: TestUser, pageId: string, reason = '') =>
  sendPublic({
    query: REQUEST_PAGE_ACCESS,
    variables: {pageId, reason},
    cookie: requester.cookie
  })

const readRequestedAt = async (reader: TestUser, notificationId: string) => {
  const {viewer} = await send(READ_REQUESTED_AT, {id: notificationId}, {cookie: reader.cookie})
  return viewer.notification.page.viewerAccessRequestedAt as string | null
}

const expectWithinLastMinute = (requestedAt: string | null) => {
  expect(requestedAt).toBeString()
  const ageMs = Date.now() - new Date(requestedAt!).getTime()
  expect(ageMs).toBeGreaterThanOrEqual(-ms('5s'))
  expect(ageMs).toBeLessThan(ms('1m'))
}

test('you read when you asked for access to a Page you can’t open', async () => {
  const {orgMate, pageId, notificationId} = await setUpUnopenablePageMention()

  const requested = await requestAccess(orgMate, pageId)
  expect(requested.errors).toBeUndefined()

  expectWithinLastMinute(await readRequestedAt(orgMate, notificationId))
})

test('you never see someone else’s request', async () => {
  const {author, orgMate, pageId, dbPageId} = await setUpUnopenablePageMention()
  const secondRecipient = await signUp()
  const secondNotificationId = await insertPageMention(
    secondRecipient.userId,
    dbPageId,
    author.userId
  )

  const requested = await requestAccess(orgMate, pageId)
  expect(requested.errors).toBeUndefined()

  expect(await readRequestedAt(secondRecipient, secondNotificationId)).toBeNull()
})

test('a request older than the owners’ window reads null', async () => {
  const {orgMate, dbPageId, notificationId} = await setUpUnopenablePageMention()
  await getKysely()
    .insertInto('PageAccessRequest')
    .values({
      pageId: dbPageId,
      userId: orgMate.userId,
      role: 'viewer',
      reason: null,
      createdAt: new Date(Date.now() - (PAGE_ACCESS_REQUEST_DAYS + 1) * ms('1d'))
    })
    .execute()

  expect(await readRequestedAt(orgMate, notificationId)).toBeNull()
})

test('no request reads null', async () => {
  const {orgMate, notificationId} = await setUpUnopenablePageMention()

  expect(await readRequestedAt(orgMate, notificationId)).toBeNull()
})

test('a token without pages:read can’t read it', async () => {
  const {orgMate, pageId, notificationId} = await setUpUnopenablePageMention()
  const requested = await requestAccess(orgMate, pageId)
  expect(requested.errors).toBeUndefined()
  const tokenWithoutPagesRead = await createPersonalAccessToken(['USERS_READ'], {
    cookie: orgMate.cookie
  })

  const res = await sendPublic({
    query: READ_REQUESTED_AT,
    variables: {id: notificationId},
    bearerToken: tokenWithoutPagesRead
  })

  expect(res.errors).toHaveLength(1)
  expect(res.errors[0].extensions.code).toBe('FORBIDDEN')
  expect(res.errors[0].message).toContain('missing required scope: pages:read')
  expect(res.errors[0].path).toEqual(REQUESTED_AT_PATH)
  expect(res.data.viewer.notification).toMatchObject({
    __typename: 'NotifyPageMentioned',
    page: {id: pageId, viewerAccessRequestedAt: null}
  })
})

test('asking again after a day refreshes the note the owners see', async () => {
  const {author, orgMate, pageId, dbPageId, notificationId} = await setUpUnopenablePageMention()
  await getKysely()
    .insertInto('PageAccessRequest')
    .values({
      pageId: dbPageId,
      userId: orgMate.userId,
      role: 'viewer',
      reason: 'Old note',
      createdAt: new Date(Date.now() - 2 * ms('1d'))
    })
    .execute()

  const requested = await requestAccess(orgMate, pageId, '  New note ')
  expect(requested.errors).toBeUndefined()

  const {public: publicRoot} = await send(READ_PENDING_REASONS, {pageId}, {cookie: author.cookie})
  expect(publicRoot.page.access.pendingRequests).toEqual([{reason: 'New note'}])
  expectWithinLastMinute(await readRequestedAt(orgMate, notificationId))
})

test('asking again within a day is still refused', async () => {
  const {orgMate, pageId, notificationId} = await setUpUnopenablePageMention()
  const first = await requestAccess(orgMate, pageId, 'First note')
  expect(first.errors).toBeUndefined()
  const firstRequestedAt = await readRequestedAt(orgMate, notificationId)
  expectWithinLastMinute(firstRequestedAt)

  const second = await requestAccess(orgMate, pageId, 'Second note')

  expect(second.errors).toHaveLength(1)
  expect(second.errors[0].extensions.code).toBe('TOO_MANY_REQUESTS')
  expect(await readRequestedAt(orgMate, notificationId)).toBe(firstRequestedAt)
})
