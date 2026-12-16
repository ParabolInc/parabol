import {decodeHtmlEntities} from '@tiptap/core'
import {serverMarkdownManager} from '../../../shared/tiptap/serverMarkdownManager'

export const PAGE_PREVIEW_MAX_BLOCKS = 3

export type PagePreviewBlock =
  | {kind: 'text'; text: string; isHeading: boolean}
  | {kind: 'list'; isOrdered: boolean; items: string[]}

interface PagePreviewOptions {
  hasTitle?: boolean
  mentionPrefix?: string
}

type MarkdownToken = ReturnType<typeof serverMarkdownManager.instance.lexer>[number]

const TEXT_BLOCK_TYPES = new Set(['paragraph', 'heading', 'blockquote', 'code'])

const getInlineText = (tokens: MarkdownToken[], mentionPrefix: string): string =>
  tokens
    .map((token): string => {
      if (token.type === 'html') return ''
      if (token.type === 'br') return ' '
      if (token.type === 'mention') return `${mentionPrefix}${token.attributes?.label ?? ''}`
      if ('tokens' in token && token.tokens) return getInlineText(token.tokens, mentionPrefix)
      if (token.type === 'text') return decodeHtmlEntities(token.text)
      return 'text' in token ? token.text : ''
    })
    .join('')

const getBlocksText = (tokens: MarkdownToken[], mentionPrefix: string): string =>
  tokens
    .map((token): string => {
      if (token.type === 'code') return token.text
      if (token.type === 'blockquote') return getBlocksText(token.tokens ?? [], mentionPrefix)
      if (token.type === 'paragraph' || token.type === 'heading' || token.type === 'text') {
        return getInlineText([token], mentionPrefix)
      }
      return ''
    })
    .join(' ')

const toPreviewText = (text: string) => text.replace(/\s+/g, ' ').trim()

const getPreviewBlock = (token: MarkdownToken, mentionPrefix: string): PagePreviewBlock | null => {
  if (token.type === 'list' || token.type === 'taskList') {
    const listItems: {tokens: MarkdownToken[]}[] = token.items
    const getItemText = token.type === 'taskList' ? getInlineText : getBlocksText
    const items = listItems
      .map((item) => toPreviewText(getItemText(item.tokens, mentionPrefix)))
      .filter(Boolean)
    return items.length > 0 ? {kind: 'list', isOrdered: !!token.ordered, items} : null
  }
  if (!TEXT_BLOCK_TYPES.has(token.type)) return null
  const text = toPreviewText(getBlocksText([token], mentionPrefix))
  return text ? {kind: 'text', text, isHeading: token.type === 'heading'} : null
}

const getPagePreviewBlocks = (
  markdown: string,
  maxBlocks = PAGE_PREVIEW_MAX_BLOCKS,
  {hasTitle = true, mentionPrefix = ''}: PagePreviewOptions = {}
) => {
  const tokens = serverMarkdownManager.instance.lexer(markdown)
  const isUntitled = !hasTitle || tokens[0]?.type === 'space'
  const bodyTokens = tokens.filter(({type}) => type !== 'space').slice(isUntitled ? 0 : 1)
  return bodyTokens
    .map((token) => getPreviewBlock(token, mentionPrefix))
    .filter((block): block is PagePreviewBlock => block !== null)
    .slice(0, maxBlocks)
}

export default getPagePreviewBlocks
