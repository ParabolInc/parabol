import getKysely from '../postgres/getKysely'
import {readPageContent, sendPublic, sendTipTap, waitUntil} from './common'
import {
  type PageNode,
  pageUserMention,
  setUpPageMention,
  writePageBlocks
} from './pageMentionFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

const UPDATE_USER_PROFILE = `
  mutation UpdateUserProfile($updatedUser: UpdateUserProfileInput!) {
    updateUserProfile(updatedUser: $updatedUser) {
      user {
        preferredName
      }
    }
  }
`

const paragraphOf = (...content: PageNode[]): PageNode => ({type: 'paragraph', content})

test('renaming someone relabels their mentions in a Page', async () => {
  const {author, orgMate, pageId} = await setUpPageMention()
  const renamedLabel = 'Renamed Teammate'
  const authorLabel = 'The Author'

  const renameResult = await sendTipTap({cookie: author.cookie, pageId}, async () => {
    await writePageBlocks(author, pageId, [
      {type: 'heading', attrs: {level: 1}, content: [{type: 'text', text: 'Roadmap'}]},
      paragraphOf(pageUserMention(orgMate.userId, 'Teammate Before')),
      paragraphOf(pageUserMention(author.userId, authorLabel))
    ])
    const res = await sendPublic({
      query: UPDATE_USER_PROFILE,
      variables: {updatedUser: {preferredName: renamedLabel}},
      cookie: orgMate.cookie
    })
    await waitUntil(async () =>
      ((await readPageContent({cookie: author.cookie}, pageId)) ?? '').includes(
        `label="${renamedLabel}"`
      )
    ).catch(() => undefined)
    return {errors: res.errors, content: await readPageContent({cookie: author.cookie}, pageId)}
  })

  expect(renameResult.errors).toBeUndefined()
  expect(renameResult.content).toContain(`label="${renamedLabel}"`)
  expect(renameResult.content).not.toContain('Teammate Before')
  expect(renameResult.content).toContain(`label="${authorLabel}"`)
})
