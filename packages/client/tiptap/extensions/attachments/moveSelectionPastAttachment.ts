import type {Editor} from '@tiptap/core'
import {NodeSelection, Selection} from '@tiptap/pm/state'

const moveSelectionPastAttachment = (editor: Editor) => {
  const {selection} = editor.state
  if (!(selection instanceof NodeSelection)) return
  editor.commands.command(({tr}) => {
    tr.setSelection(Selection.near(tr.doc.resolve(selection.to), 1))
    return true
  })
}

export default moveSelectionPastAttachment
