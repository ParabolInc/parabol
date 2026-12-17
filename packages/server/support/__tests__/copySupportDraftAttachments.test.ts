import type {JSONContent} from '@tiptap/core'
import appOrigin from '../../appOrigin'
import AuthToken from '../../database/types/AuthToken'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import copySupportDraftAttachments, {toSupportThreadContent} from '../copySupportDraftAttachments'
import SupportThreadId from '../SupportThreadId'
import {fileNode, imageNode, textParagraph} from './attachmentDoc'

const dataLoader = getNewDataLoader('copySupportDraftAttachments.test')

afterAll(() => {
  dataLoader.dispose()
})

const viewerId = 'draftSender'
const draftSrc = (ownerId: string, name: string) =>
  `${appOrigin}/assets/User/${ownerId}/assets/${name}`
const docWith = (...nodes: JSONContent[]): JSONContent => ({type: 'doc', content: nodes})

test('every attachment points into the thread’s folder with the same name', () => {
  const folderCode = SupportThreadId.toFolderCode(7)
  const content = docWith(
    textParagraph('See these'),
    imageNode(draftSrc(viewerId, 'shot.avif')),
    fileNode(draftSrc(viewerId, 'notes.txt'), 'notes.txt')
  )
  const threadContent = toSupportThreadContent(content, 7)
  expect(threadContent.content?.map(({attrs}) => attrs?.src)).toEqual([
    undefined,
    `${appOrigin}/assets/Support/${folderCode}/assets/shot.avif`,
    `${appOrigin}/assets/Support/${folderCode}/assets/notes.txt`
  ])
  expect(content.content?.[1]?.attrs?.src).toBe(draftSrc(viewerId, 'shot.avif'))
})

test('an access token is refused before anything is copied', async () => {
  const authToken = new AuthToken({sub: viewerId, tms: [], aud: 'action-pat'})
  await expect(
    copySupportDraftAttachments(docWith(imageNode(draftSrc(viewerId, 'shot.avif'))), 7, {
      authToken,
      dataLoader
    })
  ).rejects.toMatchObject({extensions: {code: 'FORBIDDEN'}})
})

test('an attachment from someone else’s folder is never copied', async () => {
  const authToken = new AuthToken({sub: viewerId, tms: []})
  await expect(
    copySupportDraftAttachments(docWith(imageNode(draftSrc('someoneElse', 'shot.avif'))), 7, {
      authToken,
      dataLoader
    })
  ).rejects.toMatchObject({extensions: {code: 'INTERNAL_SERVER_ERROR'}})
})

test('an attachment that is not one of the app’s assets is never copied', async () => {
  const authToken = new AuthToken({sub: viewerId, tms: []})
  await expect(
    copySupportDraftAttachments(
      docWith(imageNode(`https://example.com/assets/User/${viewerId}/assets/shot.avif`)),
      7,
      {authToken, dataLoader}
    )
  ).rejects.toMatchObject({extensions: {code: 'INTERNAL_SERVER_ERROR'}})
})
