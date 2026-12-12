import {convertToTipTap} from '../../utils/convertToTipTap'
import type {SupportAssetFolder} from '../getSupportAttachmentFolders'
import getSupportThreadSubject from '../getSupportThreadSubject'
import parseSupportMessageContent, {
  SUPPORT_MESSAGE_CONTENT_LIMIT
} from '../parseSupportMessageContent'
import {docOf, fileNode, imageNode, supportAssetSrc, textParagraph} from './attachmentDoc'
import doc from './doc'

test('a message keeps its text with blank lines between paragraphs', () => {
  expect(
    parseSupportMessageContent(doc('Billing question', 'Can we pay by invoice?'), [])
      .plaintextContent
  ).toBe('Billing question\n\nCan we pay by invoice?')
})

test.each([
  ['an empty doc', doc(''), 'A message needs some text or an attachment'],
  ['only spaces', doc('   '), 'A message needs some text or an attachment'],
  ['too long', doc('x'.repeat(SUPPORT_MESSAGE_CONTENT_LIMIT)), 'This message is too long']
])('%s is refused', (_name, content, message) => {
  expect(() => parseSupportMessageContent(content, [])).toThrow(
    expect.objectContaining({message, extensions: {code: 'BAD_USER_INPUT'}})
  )
})

test('a NUL is removed from the stored content and from the text', () => {
  const {content, plaintextContent} = parseSupportMessageContent(
    doc('Bill\u0000ing', '\u0000', '\u0000Q'),
    []
  )
  expect(plaintextContent).toBe('Billing\n\n\n\nQ')
  expect(JSON.stringify(content)).not.toContain('\\u0000')
  expect(() => convertToTipTap(JSON.stringify(content))).not.toThrow()
})

test('a message of only NULs needs some text', () => {
  expect(() => parseSupportMessageContent(doc('\u0000\u0000', ' \u0000'), [])).toThrow(
    expect.objectContaining({
      message: 'A message needs some text or an attachment',
      extensions: {code: 'BAD_USER_INPUT'}
    })
  )
})

test('the typed characters \\u0000 are kept, because they are not a NUL', () => {
  const {content, plaintextContent} = parseSupportMessageContent(doc('type \\u0000 here'), [])
  expect(plaintextContent).toBe('type \\u0000 here')
  expect(JSON.stringify(content)).toContain('type \\\\u0000 here')
})

const folder: SupportAssetFolder = {scope: 'Support', scopeCode: '42'}
const imageSrc = (name: string) => supportAssetSrc(`/assets/Support/42/assets/${name}.avif`)
const imageOnly = (count: number) =>
  docOf(...Array.from({length: count}, (_, index) => imageNode(imageSrc(`image${index}`))))
const fileOnly = (name: string) =>
  docOf(fileNode(supportAssetSrc('/assets/Support/42/assets/plans.pdf'), name))
const textThenImage = (text: string) => docOf(textParagraph(text), imageNode(imageSrc('a')))
const textThenImageThenEmptyParagraph = (text: string) =>
  docOf(textParagraph(text), imageNode(imageSrc('a')), {type: 'paragraph'})

test('an image-only message reads as a sent image', () => {
  expect(parseSupportMessageContent(imageOnly(1), [folder]).plaintextContent).toBe('Sent an image')
  expect(parseSupportMessageContent(imageOnly(2), [folder]).plaintextContent).toBe('Sent 2 images')
})

test('a file-only message reads as the file name', () => {
  expect(parseSupportMessageContent(fileOnly('Plans-Acme.pdf'), [folder]).plaintextContent).toBe(
    'Plans-Acme.pdf'
  )
})

test('a message with text and an image reads as its text', () => {
  expect(parseSupportMessageContent(textThenImage('Here it is'), [folder]).plaintextContent).toBe(
    'Here it is'
  )
  expect(
    parseSupportMessageContent(textThenImageThenEmptyParagraph('Here it is'), [folder])
      .plaintextContent
  ).toBe('Here it is')
})

test('a message with neither text nor an attachment is refused', () => {
  expect(() => parseSupportMessageContent(doc(''), [])).toThrow(
    expect.objectContaining({message: 'A message needs some text or an attachment'})
  )
})

const paragraphOf = (...nodes: object[]) =>
  JSON.stringify({type: 'doc', content: [{type: 'paragraph', content: nodes}]})

test('a link whose address hides a NUL never stores a javascript: address', () => {
  const {content} = parseSupportMessageContent(
    paragraphOf({
      type: 'text',
      text: 'click',
      marks: [{type: 'link', attrs: {href: 'java\u0000script:alert(1)'}}]
    }),
    []
  )
  expect(JSON.stringify(content)).not.toContain('javascript:')
})

test('a link address is checked after its NULs are removed', () => {
  const {content} = parseSupportMessageContent(
    paragraphOf({
      type: 'text',
      text: 'click',
      marks: [{type: 'link', attrs: {href: 'https://exa\u0000mple.com'}}]
    }),
    []
  )
  expect(content.content?.[0]?.content?.[0]?.marks).toEqual([
    {type: 'link', attrs: {href: 'https://example.com'}}
  ])
})

test('a NUL inside a key cannot smuggle a link past the link check', () => {
  const {content} = parseSupportMessageContent(
    paragraphOf({
      type: 'text',
      text: 'click',
      'mar\u0000ks': [{type: 'link', attrs: {href: 'javascript:alert(1)'}}]
    }),
    []
  )
  expect(content.content?.[0]?.content).toEqual([{type: 'text', text: 'click'}])
})

test('an attribute whose name holds a NUL is dropped, not renamed', () => {
  const {content} = parseSupportMessageContent(
    JSON.stringify({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          attrs: {'da\u0000ta': 'x', keep: 'y'},
          content: [{type: 'text', text: 'Hi'}]
        }
      ]
    }),
    []
  )
  expect(content.content?.[0]?.attrs).toEqual({keep: 'y'})
})

test('plain text or Markdown is refused with the parser’s message', () => {
  expect(() => parseSupportMessageContent('Hello', [])).toThrow(
    expect.objectContaining({extensions: {code: 'BAD_USER_INPUT'}})
  )
})

test.each([
  ['Billing question\n\nCan we pay by invoice?', 'Billing question'],
  ['\n\n  SAML   setup with Okta  \n\nmore', 'SAML setup with Okta'],
  ['word '.repeat(30), `${'word '.repeat(16).trim()}…`],
  ['x'.repeat(200), `${'x'.repeat(79)}…`]
])('the subject of %j is %j', (plaintext, subject) => {
  expect(getSupportThreadSubject(plaintext)).toBe(subject)
})

test('a subject never cuts an emoji in half', () => {
  expect(getSupportThreadSubject('😀'.repeat(200))).toBe(`${'😀'.repeat(79)}…`)
})
