import sleep from 'parabol-client/utils/sleep'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {CipherId} from '../utils/CipherId'
import {createPage, sendPublic, signUp} from './common'
import {insertNotifications, insertSessionUser, type TestUser} from './notificationFixtures'

export type PageNode = {
  type: string
  attrs?: Record<string, unknown>
  text?: string
  content?: PageNode[]
}

const pageMentionQuery = (name: string, extraFields = '') => `
  query ${name}($id: ID!) {
    viewer {
      notification(id: $id) {
        __typename
        ... on NotifyPageMentioned {
          id
          type
          page {
            id
            title
            access {
              viewer
            }
          }
          author {
            id
            preferredName
          }
          ${extraFields}
        }
      }
    }
  }
`

export const PAGE_MENTION_HEADER_FIELDS = pageMentionQuery('PageMentionHeaderFields')

export const PAGE_MENTION_FIELDS = pageMentionQuery('PageMentionFields', 'excerpt')

export const pageDoc = (blocks: PageNode[]) => JSON.stringify({type: 'doc', content: blocks})

export const pageUserMention = (userId: string, label: string): PageNode => ({
  type: 'pageUserMention',
  attrs: {id: userId, label}
})

const EDIT_PAGE_CONTENT = `
  mutation EditPageContent($pageId: ID!, $content: String!) {
    editPageContent(pageId: $pageId, content: $content, format: json) {
      page {
        id
      }
    }
  }
`

export const writePageBlocks = async (author: TestUser, pageId: string, blocks: PageNode[]) => {
  const res = await sendPublic({
    query: EDIT_PAGE_CONTENT,
    variables: {pageId, content: pageDoc(blocks)},
    cookie: author.cookie
  })
  expect(res.errors).toBeUndefined()
}

export const insertOrgMate = async (owner: TestUser, label: string, teamIds: string[] = []) => {
  const orgMate = await insertSessionUser(label, teamIds)
  await getKysely()
    .insertInto('OrganizationUser')
    .values({id: generateUID(), orgId: owner.orgId, userId: orgMate.userId})
    .execute()
  return orgMate
}

export const setUpPageMention = async () => {
  const author = await signUp()
  const [orgMate, pageId] = await Promise.all([
    insertOrgMate(author, 'OrgMate', [author.teamId]),
    createPage(author.cookie, author.teamId)
  ])
  return {author, orgMate, pageId, dbPageId: CipherId.fromClient(pageId)[0]}
}

export const insertPageMention = async (
  recipientUserId: string,
  dbPageId: number,
  authorUserId: string
) => {
  const [notificationId] = await insertNotifications(recipientUserId, [
    {type: 'PAGE_MENTIONED', pageId: dbPageId, authorId: authorUserId}
  ])
  return notificationId!
}

export const pageMentionRowsOf = (userId: string, dbPageId: number) =>
  getKysely()
    .selectFrom('Notification')
    .selectAll()
    .where('userId', '=', userId)
    .where('type', '=', 'PAGE_MENTIONED')
    .where('pageId', '=', dbPageId)
    .execute()

export const waitForPageMentionRows = async (userId: string, dbPageId: number, count: number) => {
  const deadline = Date.now() + 3000
  let rows = await pageMentionRowsOf(userId, dbPageId)
  while (rows.length < count && Date.now() < deadline) {
    await sleep(100)
    rows = await pageMentionRowsOf(userId, dbPageId)
  }
  return rows
}
