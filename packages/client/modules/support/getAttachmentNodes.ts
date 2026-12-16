import type {JSONContent} from '@tiptap/core'
import ATTACHMENT_NODE_TYPES from '../../tiptap/extensions/attachments/ATTACHMENT_NODE_TYPES'

const getAttachmentNodes = (content: JSONContent): JSONContent[] => {
  if (content.type && ATTACHMENT_NODE_TYPES.has(content.type)) return [content]
  return (content.content ?? []).flatMap(getAttachmentNodes)
}

export default getAttachmentNodes
