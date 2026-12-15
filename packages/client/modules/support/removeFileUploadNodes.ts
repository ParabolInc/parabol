import type {Editor} from '@tiptap/core'

const removeFileUploadNodes = (editor: Editor) => {
  const uploadPositions: number[] = []
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'fileUpload') uploadPositions.push(pos)
  })
  if (uploadPositions.length === 0) return
  const tr = editor.state.tr
  uploadPositions.reverse().forEach((pos) => {
    tr.delete(pos, pos + tr.doc.nodeAt(pos)!.nodeSize)
  })
  editor.view.dispatch(tr)
}

export default removeFileUploadNodes
