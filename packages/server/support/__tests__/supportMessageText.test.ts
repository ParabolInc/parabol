import {convertToTipTap} from '../../utils/convertToTipTap'
import getSupportThreadSubject from '../getSupportThreadSubject'
import parseSupportMessageContent, {
  SUPPORT_MESSAGE_CONTENT_LIMIT
} from '../parseSupportMessageContent'
import doc from './doc'

test('a message keeps its text with blank lines between paragraphs', () => {
  expect(
    parseSupportMessageContent(doc('Billing question', 'Can we pay by invoice?')).plaintextContent
  ).toBe('Billing question\n\nCan we pay by invoice?')
})

test.each([
  ['an empty doc', doc(''), 'A message needs some text'],
  ['only spaces', doc('   '), 'A message needs some text'],
  ['too long', doc('x'.repeat(SUPPORT_MESSAGE_CONTENT_LIMIT)), 'This message is too long']
])('%s is refused', (_name, content, message) => {
  expect(() => parseSupportMessageContent(content)).toThrow(
    expect.objectContaining({message, extensions: {code: 'BAD_USER_INPUT'}})
  )
})

test('a NUL is removed from the stored content and from the text', () => {
  const {content, plaintextContent} = parseSupportMessageContent(
    doc('Bill\u0000ing', '\u0000', '\u0000Q')
  )
  expect(plaintextContent).toBe('Billing\n\n\n\nQ')
  expect(JSON.stringify(content)).not.toContain('\\u0000')
  expect(() => convertToTipTap(JSON.stringify(content))).not.toThrow()
})

test('a message of only NULs needs some text', () => {
  expect(() => parseSupportMessageContent(doc('\u0000\u0000', ' \u0000'))).toThrow(
    expect.objectContaining({
      message: 'A message needs some text',
      extensions: {code: 'BAD_USER_INPUT'}
    })
  )
})

test('the typed characters \\u0000 are kept, because they are not a NUL', () => {
  const {content, plaintextContent} = parseSupportMessageContent(doc('type \\u0000 here'))
  expect(plaintextContent).toBe('type \\u0000 here')
  expect(JSON.stringify(content)).toContain('type \\\\u0000 here')
})

test('plain text or Markdown is refused with the parser’s message', () => {
  expect(() => parseSupportMessageContent('Hello')).toThrow(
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
