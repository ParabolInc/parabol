import {generateText, type JSONContent} from '@tiptap/core'
import {GraphQLError} from 'graphql'
import {serverTipTapExtensions} from 'parabol-client/shared/tiptap/serverTipTapExtensions'
import {convertToTipTap} from '../utils/convertToTipTap'

export const SUPPORT_MESSAGE_CONTENT_LIMIT = 100_000

export interface ParsedSupportMessage {
  content: JSONContent
  plaintextContent: string
}

const refuse = (message: string) =>
  new GraphQLError(message, {extensions: {code: 'BAD_USER_INPUT'}})

const removeNul = (text: string) => text.replaceAll('\u0000', '')

const isEmptyTextNode = (value: unknown) =>
  typeof value === 'object' &&
  value !== null &&
  'type' in value &&
  value.type === 'text' &&
  'text' in value &&
  value.text === ''

// Postgres rejects U+0000 in text and jsonb. A text node that held only NULs is dropped, because the editor schema refuses empty text
const withoutNul = (value: unknown): unknown => {
  if (typeof value === 'string') return removeNul(value)
  if (Array.isArray(value)) return value.map(withoutNul).filter((item) => !isEmptyTextNode(item))
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [removeNul(key), withoutNul(entry)])
    )
  }
  return value
}

export default function parseSupportMessageContent(content: string): ParsedSupportMessage {
  if (content.length > SUPPORT_MESSAGE_CONTENT_LIMIT) throw refuse('This message is too long')
  const tipTapContent = withoutNul(convertToTipTap(content)) as JSONContent
  const plaintextContent = generateText(tipTapContent, serverTipTapExtensions)
  if (!plaintextContent.trim()) throw refuse('A message needs some text')
  return {content: tipTapContent, plaintextContent}
}
