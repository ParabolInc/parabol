import appOrigin from '../../appOrigin'
import type {SupportAssetFolder} from '../getSupportAttachmentFolders'
import parseSupportMessageContent from '../parseSupportMessageContent'
import {docOf, fileNode, imageNode, supportAssetSrc, textParagraph} from './attachmentDoc'

const folder: SupportAssetFolder = {scope: 'Support', scopeCode: '42'}
const noteFolder: SupportAssetFolder = {scope: 'SupportNote', scopeCode: '42'}
const src = `${appOrigin}/assets/Support/42/assets/abc.avif`

const FOREIGN_ATTACHMENT =
  'This message has an attachment from somewhere else. Attach the file again.'

const expectRefused = (content: string, folders: SupportAssetFolder[], message: string) => {
  expect(() => parseSupportMessageContent(content, folders)).toThrow(
    expect.objectContaining({message, extensions: {code: 'BAD_USER_INPUT'}})
  )
}

test('an image from the thread folder is accepted', () => {
  const {content} = parseSupportMessageContent(docOf(imageNode(src)), [folder])
  expect(content.content?.[0]).toMatchObject({type: 'imageBlock', attrs: {src}})
})

test('a file from the thread folder is accepted', () => {
  const fileSrc = supportAssetSrc('/assets/Support/42/assets/plan.pdf')
  const {content} = parseSupportMessageContent(docOf(fileNode(fileSrc, 'plan.pdf')), [folder])
  expect(content.content?.[0]).toMatchObject({type: 'fileBlock', attrs: {src: fileSrc}})
})

test('a note may carry an attachment from the thread’s reply folder', () => {
  expect(() =>
    parseSupportMessageContent(docOf(imageNode(src)), [folder, noteFolder])
  ).not.toThrow()
})

test.each([
  ['a blob url', 'blob:x'],
  ['a data url', 'data:image/png;base64,AA=='],
  ['an outside site', 'https://example.com/a.png'],
  ['another thread', supportAssetSrc('/assets/Support/43/assets/a.avif')],
  ['another scope', supportAssetSrc('/assets/Team/42/assets/a.avif')],
  ['a parent segment', supportAssetSrc('/assets/Support/42/assets/../x.avif')],
  ['another asset type', supportAssetSrc('/assets/Support/42/picture/a.avif')],
  ['a different origin', 'https://attacker.example/assets/Support/42/assets/a.avif'],
  ['an encoded parent segment', supportAssetSrc('/assets/Support/42/assets/%2e%2e%2Fx.avif')],
  ['a query string', supportAssetSrc('/assets/Support/42/assets/a.avif?x=1')],
  ['an empty query string', supportAssetSrc('/assets/Support/42/assets/a.avif?')],
  ['a fragment', supportAssetSrc('/assets/Support/42/assets/a.avif#x')],
  ['a user name', src.replace('://', '://user@')],
  ['a relative path', '/assets/Support/42/assets/a.avif'],
  ['a protocol-relative path', `//${new URL(appOrigin).host}/assets/Support/42/assets/a.avif`],
  ['a non-canonical folder code', supportAssetSrc('/assets/Support/042/assets/a.avif')]
])('an attachment from %s is refused', (_name, attachmentSrc) => {
  expectRefused(docOf(imageNode(attachmentSrc)), [folder], FOREIGN_ATTACHMENT)
  expectRefused(docOf(fileNode(attachmentSrc, 'a.pdf')), [folder], FOREIGN_ATTACHMENT)
})

test('an attachment from another folder nested in a list is refused', () => {
  const nestedImage = {
    type: 'bulletList',
    content: [
      {
        type: 'listItem',
        content: [
          textParagraph('See'),
          imageNode(supportAssetSrc('/assets/Support/43/assets/a.avif'))
        ]
      }
    ]
  }
  expectRefused(docOf(nestedImage), [folder], FOREIGN_ATTACHMENT)
})

test('a file-only message whose file has no name is refused', () => {
  const namelessFile = {
    type: 'fileBlock',
    attrs: {src: supportAssetSrc('/assets/Support/42/assets/plan.pdf'), name: null}
  }
  expectRefused(docOf(namelessFile), [folder], 'A message needs some text or an attachment')
})

test('a reply cannot point at a note’s attachment', () => {
  expectRefused(
    docOf(imageNode(supportAssetSrc('/assets/SupportNote/42/assets/a.avif'))),
    [folder],
    FOREIGN_ATTACHMENT
  )
})

test('an attachment still uploading is refused', () => {
  expectRefused(
    docOf(textParagraph('Here it is'), {type: 'fileUpload'}),
    [folder],
    "This message has an attachment that hasn't finished uploading"
  )
})

test.each([
  [
    'a table',
    {
      type: 'table',
      content: [
        {
          type: 'tableRow',
          content: [{type: 'tableCell', content: [textParagraph('cell')]}]
        }
      ]
    }
  ],
  ['an embed', {type: 'embedBlock', attrs: {url: 'https://example.com'}}]
])('%s is refused', (_name, node) => {
  expectRefused(
    docOf(textParagraph('Look'), node),
    [folder],
    "This message has content a support conversation can't show"
  )
})
