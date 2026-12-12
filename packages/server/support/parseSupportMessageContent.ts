import {generateText, type JSONContent} from '@tiptap/core'
import {GraphQLError} from 'graphql'
import SUPPORT_MESSAGE_NODE_TYPES from 'parabol-client/shared/tiptap/SUPPORT_MESSAGE_NODE_TYPES'
import {serverTipTapExtensions} from 'parabol-client/shared/tiptap/serverTipTapExtensions'
import appOrigin from '../appOrigin'
import {convertToTipTap} from '../utils/convertToTipTap'
import type {SupportAssetFolder} from './getSupportAttachmentFolders'
import getSupportAttachmentNodes from './getSupportAttachmentNodes'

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

const SUPPORT_ASSET_PATH =
  /^\/assets\/(Support|SupportNote|User)\/([^/]+)\/assets\/([\w-]+\.[\w-]+)$/

const assertSupportNodeTypes = (node: JSONContent) => {
  if (node.type === 'fileUpload') {
    throw refuse("This message has an attachment that hasn't finished uploading")
  }
  if (!node.type || !SUPPORT_MESSAGE_NODE_TYPES.has(node.type)) {
    throw refuse("This message has content a support conversation can't show")
  }
  node.content?.forEach(assertSupportNodeTypes)
}

const isInAttachmentFolder = (src: unknown, attachmentFolders: SupportAssetFolder[]) => {
  if (typeof src !== 'string' || !URL.canParse(src)) return false
  const url = new URL(src)
  if (url.origin !== appOrigin || src !== `${appOrigin}${url.pathname}`) return false
  const [, scope, scopeCode, name] = url.pathname.match(SUPPORT_ASSET_PATH) ?? []
  if (!name) return false
  return attachmentFolders.some(
    (folder) => folder.scope === scope && folder.scopeCode === scopeCode
  )
}

const getPlaintextContent = (content: JSONContent, attachmentNodes: JSONContent[]) => {
  const text = generateText(content, serverTipTapExtensions, {
    textSerializers: {
      imageBlock: () => '',
      fileBlock: ({node}) => (typeof node.attrs.name === 'string' ? node.attrs.name : '')
    }
  }).trim()
  if (text) return text
  const imageCount = attachmentNodes.filter(({type}) => type === 'imageBlock').length
  if (imageCount === 1) return 'Sent an image'
  if (imageCount > 1) return `Sent ${imageCount} images`
  throw refuse('A message needs some text or an attachment')
}

export default function parseSupportMessageContent(
  content: string,
  attachmentFolders: SupportAssetFolder[]
): ParsedSupportMessage {
  if (content.length > SUPPORT_MESSAGE_CONTENT_LIMIT) throw refuse('This message is too long')
  const tipTapContent = convertToTipTap(removeNulBeforeValidation(content))
  assertSupportNodeTypes(tipTapContent)
  const attachmentNodes = getSupportAttachmentNodes(tipTapContent)
  if (!attachmentNodes.every((node) => isInAttachmentFolder(node.attrs?.src, attachmentFolders))) {
    throw refuse('This message has an attachment from somewhere else. Attach the file again.')
  }
  const plaintextContent = getPlaintextContent(tipTapContent, attachmentNodes)
  return {content: tipTapContent, plaintextContent}
}
