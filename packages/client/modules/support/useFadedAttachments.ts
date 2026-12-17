import type {Editor} from '@tiptap/core'
import {Plugin, PluginKey} from '@tiptap/pm/state'
import {Decoration, DecorationSet} from '@tiptap/pm/view'
import {useEffect} from 'react'
import ATTACHMENT_NODE_TYPES from '../../tiptap/extensions/attachments/ATTACHMENT_NODE_TYPES'

const fadedAttachmentsKey = new PluginKey<DecorationSet>('fadedAttachments')

const fadedAttachmentsPlugin = new Plugin<DecorationSet>({
  key: fadedAttachmentsKey,
  state: {
    init: () => DecorationSet.empty,
    apply: (tr, decorations) =>
      tr.getMeta(fadedAttachmentsKey) ?? decorations.map(tr.mapping, tr.doc)
  },
  props: {
    decorations: (state) => fadedAttachmentsKey.getState(state)
  }
})

const useFadedAttachments = (editor: Editor | null, fadedSrcs: string[], content: string) => {
  const fadedSrcsKey = fadedSrcs.join('\n')
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    editor.registerPlugin(fadedAttachmentsPlugin)
    return () => {
      if (!editor.isDestroyed) editor.unregisterPlugin(fadedAttachmentsKey)
    }
  }, [editor])
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    const fadedDecorations: Decoration[] = []
    editor.state.doc.descendants((node, pos) => {
      if (!ATTACHMENT_NODE_TYPES.has(node.type.name)) return true
      if (fadedSrcs.includes(node.attrs.src)) {
        fadedDecorations.push(Decoration.node(pos, pos + node.nodeSize, {class: 'opacity-45'}))
      }
      return false
    })
    const decorations = DecorationSet.create(editor.state.doc, fadedDecorations)
    editor.view.dispatch(editor.state.tr.setMeta(fadedAttachmentsKey, decorations))
  }, [editor, fadedSrcsKey, content])
}

export default useFadedAttachments
