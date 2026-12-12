import type {Editor} from '@tiptap/core'
import moveSelectionPastAttachment from './moveSelectionPastAttachment'

const uploadCommentAttachmentFiles = async (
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
    await editor.storage.fileUpload.onUpload(file, editor, targetType, insertPos)
    insertPos = undefined
  }
}

export default uploadCommentAttachmentFiles
