import type {JSONContent} from '@tiptap/core'

const ATTACHMENT_NODE_TYPES: ReadonlySet<string> = new Set(['imageBlock', 'fileBlock'])

export default function getSupportAttachmentNodes(content: JSONContent): JSONContent[] {
  const ownNodes = content.type && ATTACHMENT_NODE_TYPES.has(content.type) ? [content] : []
  return ownNodes.concat((content.content ?? []).flatMap(getSupportAttachmentNodes))
}
