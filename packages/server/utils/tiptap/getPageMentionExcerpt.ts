import type {JSONContent} from '@tiptap/core'
import {getPageMarkdownBlocks, PAGE_BLOCK_SEPARATOR} from './getPageMarkdownBlocks'

const isLeafBlock = (node: JSONContent) =>
  !node.content?.some((child) => Array.isArray(child.content))

const getLeafBlocks = (nodes: JSONContent[]): JSONContent[] =>
  nodes.flatMap((node) => (isLeafBlock(node) ? [node] : getLeafBlocks(node.content ?? [])))

const holdsMention = (block: JSONContent, userId: string) =>
  !!block.content?.some((child) => child.type === 'pageUserMention' && child.attrs?.id === userId)

const holdsText = (block: JSONContent) =>
  !!block.content?.some(
    (child) => child.type === 'pageUserMention' || (child.type === 'text' && !!child.text?.trim())
  )

const toExcerpt = (blocks: JSONContent[]) =>
  getPageMarkdownBlocks(blocks).join(PAGE_BLOCK_SEPARATOR)

export const getPageMentionExcerpt = (doc: JSONContent, mentionedUserId: string) => {
  const [firstBlock, ...otherBlocks] = doc.content ?? []
  const title = firstBlock?.type === 'heading' ? firstBlock : undefined
  if (title && holdsMention(title, mentionedUserId)) return toExcerpt([title])

  const bodyBlocks = getLeafBlocks(title ? otherBlocks : (doc.content ?? []))
  const mentionIdx = bodyBlocks.findIndex((block) => holdsMention(block, mentionedUserId))
  if (mentionIdx === -1) return null

  const mentionBlock = bodyBlocks[mentionIdx]!
  const blockBefore = bodyBlocks.slice(0, mentionIdx).findLast(holdsText)
  return toExcerpt(blockBefore ? [blockBefore, mentionBlock] : [mentionBlock])
}
