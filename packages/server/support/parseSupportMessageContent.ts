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

const isNulOnlyTextNode = (value: unknown) =>
  typeof value === 'object' &&
  value !== null &&
  'type' in value &&
  value.type === 'text' &&
  'text' in value &&
  typeof value.text === 'string' &&
  value.text !== '' &&
  removeNul(value.text) === ''

// Postgres rejects U+0000 in text and jsonb. A key holding one is dropped, never renamed, and a text node that held only NULs is dropped, because the editor schema refuses empty text
const withoutNul = (value: unknown): unknown => {
  if (typeof value === 'string') return removeNul(value)
  if (Array.isArray(value)) return value.filter((item) => !isNulOnlyTextNode(item)).map(withoutNul)
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !key.includes('\u0000'))
        .map(([key, entry]) => [key, withoutNul(entry)])
    )
  }
  return value
}

const removeNulBeforeValidation = (content: string) => {
  let parsed: unknown
  try {
    parsed = JSON.parse(content)
  } catch {
    return content
  }
  return JSON.stringify(withoutNul(parsed))
}

export default function parseSupportMessageContent(content: string): ParsedSupportMessage {
  if (content.length > SUPPORT_MESSAGE_CONTENT_LIMIT) throw refuse('This message is too long')
  const tipTapContent = convertToTipTap(removeNulBeforeValidation(content))
  const plaintextContent = generateText(tipTapContent, serverTipTapExtensions)
  if (!plaintextContent.trim()) throw refuse('A message needs some text')
  return {content: tipTapContent, plaintextContent}
}
