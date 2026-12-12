import '../../__tests__/installHappyDom'
import type {Editor} from '@tiptap/core'
import {act, createElement} from 'react'
import {createRoot} from 'react-dom/client'
import {useTipTapCommentEditor} from '../../../../hooks/useTipTapCommentEditor'
import SUPPORT_MESSAGE_NODE_TYPES from '../../../../shared/tiptap/SUPPORT_MESSAGE_NODE_TYPES'
import type {CommentAttachmentsConfig} from '../getCommentAttachmentExtensions'

jest.mock('../../../../hooks/useAtmosphere', () => ({__esModule: true, default: () => ({})}))
jest.mock('../../../../hooks/useTipTapTaskEditor', () => ({
  useTipTapTaskEditor: () => ({editor: null})
}))
jest.mock('../../../../utils/tiptapMentionConfig', () => ({tiptapMentionConfig: () => ({})}))
jest.mock('../../fileUpload/FileUploadView', () => ({FileUploadView: () => null}))

const EMPTY_DOC = JSON.stringify({type: 'doc', content: [{type: 'paragraph'}]})
const ATTACHMENTS: CommentAttachmentsConfig = {
  assetScope: 'Support',
  scopeKey: 'folder-code',
  highestTier: 'starter',
  acceptsFiles: true
}

const mountEditor = async (attachments?: CommentAttachmentsConfig) => {
  let mounted: Editor | null = null
  const Probe = () => {
    mounted = useTipTapCommentEditor(EMPTY_DOC, {readOnly: true, attachments}).editor
    return null
  }
  const root = createRoot(document.createElement('div'))
  await act(async () => root.render(createElement(Probe)))
  const editor = mounted as Editor | null
  if (!editor) throw new Error('The comment editor never mounted')
  return {editor, unmount: () => act(async () => root.unmount())}
}

const getNodeNames = (editor: Editor) => new Set(Object.keys(editor.schema.nodes))

test('a comment editor with attachments allows the same nodes the server accepts in a support message', async () => {
  const {editor, unmount} = await mountEditor(ATTACHMENTS)
  const nodeNames = getNodeNames(editor)
  nodeNames.delete('fileUpload')
  expect(nodeNames).toEqual(new Set(SUPPORT_MESSAGE_NODE_TYPES))
  await unmount()
})

test('attachments add the image, file row and upload nodes and nothing else', async () => {
  const withoutAttachments = await mountEditor()
  const withAttachments = await mountEditor(ATTACHMENTS)
  const added = [...getNodeNames(withAttachments.editor)].filter(
    (name) => !getNodeNames(withoutAttachments.editor).has(name)
  )
  expect(added.sort()).toEqual(['fileBlock', 'fileUpload', 'imageBlock'])
  expect(withoutAttachments.editor.extensionManager.extensions.map(({name}) => name)).not.toEqual(
    expect.arrayContaining(['imageBlock', 'fileBlock', 'fileUpload'])
  )
  await withoutAttachments.unmount()
  await withAttachments.unmount()
})

test('attachments make images compact, without an expand button, and scope uploads to the thread', async () => {
  const {editor, unmount} = await mountEditor(ATTACHMENTS)
  expect(editor.storage.imageBlock.compact).toBe(true)
  expect(editor.storage.imageBlock.expandButton).toBe(false)
  expect(editor.extensionStorage.fileUpload).toMatchObject({
    assetScope: 'Support',
    scopeKey: 'folder-code'
  })
  expect(editor.isEditable).toBe(false)
  await unmount()
})
