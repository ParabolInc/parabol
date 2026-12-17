import type {Editor} from '@tiptap/core'

export const getAttrsUpdateBySrc = (
  editor: Editor,
  nodeTypes: readonly string[],
  srcs: readonly string[],
  attrs: Record<string, unknown>
) => {
  if (editor.isDestroyed) return null
  const {tr} = editor.state
  editor.state.doc.descendants((node, pos) => {
    if (!nodeTypes.includes(node.type.name) || !srcs.includes(node.attrs.src)) return
    Object.entries(attrs).forEach(([attr, value]) => tr.setNodeAttribute(pos, attr, value))
  })
  return tr.docChanged ? tr : null
}
