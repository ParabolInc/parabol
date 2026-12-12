import type {JSONContent} from '@tiptap/core'
import ATTACHMENT_NODE_TYPES from '../../tiptap/extensions/attachments/ATTACHMENT_NODE_TYPES'

const CONTENT_NODE_TYPES = new Set([...ATTACHMENT_NODE_TYPES, 'mention', 'emojiMention'])

const hasSupportMessageContent = (content: JSONContent): boolean => {
  if (content.type === 'text') return !!content.text?.trim()
  if (content.type && CONTENT_NODE_TYPES.has(content.type)) return true
  return (content.content ?? []).some(hasSupportMessageContent)
}

export default hasSupportMessageContent
