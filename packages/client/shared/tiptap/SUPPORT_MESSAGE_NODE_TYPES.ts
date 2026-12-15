const SUPPORT_MESSAGE_NODE_TYPES: ReadonlySet<string> = new Set([
  'doc',
  'paragraph',
  'text',
  'heading',
  'blockquote',
  'bulletList',
  'orderedList',
  'listItem',
  'codeBlock',
  'hardBreak',
  'horizontalRule',
  'mention',
  'emojiMention',
  'taskTag',
  'popoverMention',
  'loom',
  'imageBlock',
  'fileBlock'
])

export default SUPPORT_MESSAGE_NODE_TYPES
