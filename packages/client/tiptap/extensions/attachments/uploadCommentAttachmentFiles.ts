import type {Editor, EditorEvents} from '@tiptap/core'
import getInsertedAttachmentSrcs from './getInsertedAttachmentSrcs'
import moveSelectionPastAttachment from './moveSelectionPastAttachment'

const pendingInsertsByEditor = new WeakMap<Editor, Promise<void>>()

const waitForInsert = (editor: Editor, upload: Promise<void>) =>
  new Promise<void>((resolve) => {
    const finish = () => {
      editor.off('transaction', onTransaction)
      resolve()
    }
    const onTransaction = ({transaction}: EditorEvents['transaction']) => {
      if (getInsertedAttachmentSrcs([transaction]).size > 0) finish()
    }
    editor.on('transaction', onTransaction)
    upload.then(finish, finish)
  })

const insertAttachmentFiles = async (
  editor: Editor,
  files: File[],
  acceptsFiles: boolean,
  pos?: number
) => {
  let insertPos = pos
  for (const file of files) {
    const targetType = file.type.startsWith('image/') ? 'image' : 'file'
    if (targetType === 'file' && !acceptsFiles) continue
    if (insertPos === undefined) moveSelectionPastAttachment(editor)
    const upload = editor.storage.fileUpload.onUpload(file, editor, targetType, insertPos)
    await waitForInsert(editor, upload)
    insertPos = undefined
  }
}

export const getPendingAttachmentInserts = (editor: Editor) => pendingInsertsByEditor.get(editor)

const uploadCommentAttachmentFiles = (
  editor: Editor,
  files: File[],
  acceptsFiles: boolean,
  pos?: number
) => {
  const earlierInserts = pendingInsertsByEditor.get(editor) ?? Promise.resolve()
  const pendingInserts = earlierInserts.then(() =>
    insertAttachmentFiles(editor, files, acceptsFiles, pos)
  )
  pendingInsertsByEditor.set(editor, pendingInserts)
  const forgetInserts = () => {
    if (pendingInsertsByEditor.get(editor) === pendingInserts) pendingInsertsByEditor.delete(editor)
  }
  pendingInserts.then(forgetInserts, forgetInserts)
  return pendingInserts
}

export default uploadCommentAttachmentFiles
