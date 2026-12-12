import type {Editor} from '@tiptap/core'
import uploadCommentAttachmentFiles from '../uploadCommentAttachmentFiles'

const makeEditor = () => {
  const onUpload = jest.fn(async () => {})
  const editor = {
    state: {selection: {}},
    storage: {fileUpload: {onUpload}},
    on: jest.fn(),
    off: jest.fn()
  } as unknown as Editor
  return {editor, onUpload}
}

const image = new File(['png'], 'shot.png', {type: 'image/png'})
const secondImage = new File(['jpg'], 'photo.jpg', {type: 'image/jpeg'})
const pdf = new File(['pdf'], 'invoice.pdf', {type: 'application/pdf'})

test('images become image blocks, in order, the first at the drop point', async () => {
  const {editor, onUpload} = makeEditor()
  await uploadCommentAttachmentFiles(editor, [image, secondImage], false, 12)
  expect(onUpload.mock.calls).toEqual([
    [image, editor, 'image', 12],
    [secondImage, editor, 'image', undefined]
  ])
})

test('other files are skipped where the composer takes only images', async () => {
  const {editor, onUpload} = makeEditor()
  await uploadCommentAttachmentFiles(editor, [pdf, image], false, 4)
  expect(onUpload.mock.calls).toEqual([[image, editor, 'image', 4]])
})

test('other files become file rows where the composer takes files', async () => {
  const {editor, onUpload} = makeEditor()
  await uploadCommentAttachmentFiles(editor, [pdf, image], true)
  expect(onUpload.mock.calls).toEqual([
    [pdf, editor, 'file', undefined],
    [image, editor, 'image', undefined]
  ])
})
