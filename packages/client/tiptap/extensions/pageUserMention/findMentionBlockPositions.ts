import type {Node} from '@tiptap/pm/model'

const holdsMention = (block: Node, userId: string) => {
  for (let index = 0; index < block.childCount; index++) {
    const child = block.child(index)
    if (child.type.name === 'pageUserMention' && child.attrs.id === userId) return true
  }
  return false
}

export const findMentionBlockPositions = (doc: Node, userId: string) => {
  const positions: number[] = []
  doc.descendants((node, pos) => {
    if (positions.length > 0) return false
    if (!node.isTextblock) return true
    if (holdsMention(node, userId)) positions.push(pos)
    return false
  })
  return positions
}
