import type {JSONContent} from '@tiptap/core'
import ATTACHMENT_NODE_TYPES from '../../tiptap/extensions/attachments/ATTACHMENT_NODE_TYPES'

const mapAttachmentNodes = (
  content: JSONContent,
  mapAttachment: (attachment: JSONContent) => JSONContent | null
): JSONContent => {
  if (!content.content) return content
  return {
    ...content,
    content: content.content.flatMap((child) => {
      if (!child.type || !ATTACHMENT_NODE_TYPES.has(child.type)) {
        return [mapAttachmentNodes(child, mapAttachment)]
      }
      const mappedAttachment = mapAttachment(child)
      return mappedAttachment ? [mappedAttachment] : []
    })
  }
}

export default mapAttachmentNodes
