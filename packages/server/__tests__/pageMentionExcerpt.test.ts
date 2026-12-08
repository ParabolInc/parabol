import type {Doc, XmlElement, XmlText} from 'yjs'
import getKysely from '../postgres/getKysely'
import {CipherId} from '../utils/CipherId'
import {createPage, sendPublic, sendTipTap} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {send, type TestUser} from './notificationFixtures'
import {
  insertPageMention,
  PAGE_MENTION_FIELDS,
  type PageNode,
  pageDoc,
  pageUserMention,
  setUpPageMention
} from './pageMentionFixtures'

afterAll(async () => {
  await getKysely().destroy()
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

const PAGE_CONTENT = `
  query PageContent($pageId: ID!) {
    public {
      page(pageId: $pageId) {
        content(format: markdown)
      }
    }
  }
`

const EXCERPT_PATH = ['viewer', 'notification', 'excerpt']
const MENTION_BLOCK_INDEX = 3

const textNode = (text: string): PageNode => ({type: 'text', text})
const paragraphOf = (...content: PageNode[]): PageNode => ({type: 'paragraph', content})
const titleBlock: PageNode = {
  type: 'heading',
  attrs: {level: 1},
  content: [textNode('Roadmap')]
}

const mentionPageBlocks = (mentioned: TestUser): PageNode[] => [
  titleBlock,
  paragraphOf(textNode('Next')),
  paragraphOf(textNode('The integration platform lands in Now.')),
  paragraphOf(
    textNode('Timeline retros: '),
    pageUserMention(mentioned.userId, 'Ana'),
    textNode(' can you run the pilot?')
  ),
  paragraphOf(pageUserMention(mentioned.userId, 'Ana'), textNode(' again'))
]

const writePage = async (author: TestUser, pageId: string, blocks: PageNode[]) => {
  const res = await sendPublic({
    query: EDIT_PAGE_CONTENT,
    variables: {pageId, content: pageDoc(blocks)},
    cookie: author.cookie
  })
  expect(res.errors).toBeUndefined()
}

const setUpMentionedPage = async () => {
  const {author, orgMate, pageId, dbPageId} = await setUpPageMention()
  await writePage(author, pageId, mentionPageBlocks(orgMate))
  const notificationId = await insertPageMention(orgMate.userId, dbPageId, author.userId)
  return {author, orgMate, pageId, dbPageId, notificationId}
}

const setPageTitle = (dbPageId: number, title: string) =>
  getKysely().updateTable('Page').set({title}).where('id', '=', dbPageId).execute()

const readMarkdown = async (author: TestUser, pageId: string) => {
  const res = await sendPublic({query: PAGE_CONTENT, variables: {pageId}, cookie: author.cookie})
  return res.data?.public?.page?.content as string | null | undefined
}

const waitFor = async (isDone: () => Promise<boolean>) => {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (await isDone()) return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('Timed out waiting for the Page to sync')
}

test('the recipient reads the block with their mention and the one before it', async () => {
  const {orgMate, notificationId} = await setUpMentionedPage()

  const {viewer} = await send(PAGE_MENTION_FIELDS, {id: notificationId}, {cookie: orgMate.cookie})

  expect(viewer.notification.excerpt).toContain('can you run the pilot')
  expect(viewer.notification.excerpt).toContain('The integration platform lands in Now.')
  expect(viewer.notification.excerpt).not.toContain('Next')
  expect(viewer.notification.excerpt).not.toContain('again')
})

test('the excerpt reflects unsaved edits', async () => {
  const {author, orgMate, pageId, notificationId} = await setUpMentionedPage()

  await sendTipTap({cookie: author.cookie, pageId}, async (doc: Doc) => {
    const mentionBlock = doc.getXmlFragment('default').get(MENTION_BLOCK_INDEX) as XmlElement
    ;(mentionBlock.get(0) as XmlText).insert(0, 'Live ')
    await waitFor(async () => (await readMarkdown(author, pageId))?.includes('Live ') ?? false)

    const {viewer} = await send(PAGE_MENTION_FIELDS, {id: notificationId}, {cookie: orgMate.cookie})

    expect(viewer.notification.excerpt).toContain('Live ')
  })
})

test('the excerpt is null once the mention is deleted', async () => {
  const {author, orgMate, pageId, notificationId} = await setUpMentionedPage()
  await writePage(author, pageId, [titleBlock, paragraphOf(textNode('Nobody is mentioned now'))])

  const {viewer} = await send(PAGE_MENTION_FIELDS, {id: notificationId}, {cookie: orgMate.cookie})

  expect(viewer.notification).toMatchObject({
    __typename: 'NotifyPageMentioned',
    id: notificationId,
    excerpt: null
  })
})

test("someone who can't open the Page gets FORBIDDEN on excerpt", async () => {
  const {author, orgMate} = await setUpPageMention()
  const pageWithoutTeam = await createPage(author.cookie)
  const [dbPageWithoutTeam] = CipherId.fromClient(pageWithoutTeam)
  await writePage(author, pageWithoutTeam, mentionPageBlocks(orgMate))
  await setPageTitle(dbPageWithoutTeam, 'Quarterly plan')
  const notificationId = await insertPageMention(orgMate.userId, dbPageWithoutTeam, author.userId)

  const res = await sendPublic({
    query: PAGE_MENTION_FIELDS,
    variables: {id: notificationId},
    cookie: orgMate.cookie
  })

  expect(res.errors).toHaveLength(1)
  expect(res.errors[0].extensions.code).toBe('FORBIDDEN')
  expect(res.errors[0].path).toEqual(EXCERPT_PATH)
  expect(res.data.viewer.notification).toMatchObject({
    excerpt: null,
    page: {id: pageWithoutTeam, title: 'Quarterly plan'},
    author: {id: author.userId, preferredName: expect.toBeString()}
  })
})

test("a token without pages:read can't read the excerpt", async () => {
  const {author, orgMate, dbPageId, notificationId} = await setUpMentionedPage()
  await setPageTitle(dbPageId, 'Quarterly plan')
  const tokenWithoutPagesRead = await createPersonalAccessToken(['USERS_READ'], {
    cookie: orgMate.cookie
  })

  const res = await sendPublic({
    query: PAGE_MENTION_FIELDS,
    variables: {id: notificationId},
    bearerToken: tokenWithoutPagesRead
  })

  expect(res.errors).toHaveLength(1)
  expect(res.errors[0].extensions.code).toBe('FORBIDDEN')
  expect(res.errors[0].path).toEqual(EXCERPT_PATH)
  expect(res.data.viewer.notification).toMatchObject({
    excerpt: null,
    page: {title: 'Quarterly plan'},
    author: {id: author.userId, preferredName: expect.toBeString()}
  })
})

test("another person's notification is null", async () => {
  const {author, notificationId} = await setUpMentionedPage()

  const {viewer} = await send(PAGE_MENTION_FIELDS, {id: notificationId}, {cookie: author.cookie})

  expect(viewer.notification).toBeNull()
})
