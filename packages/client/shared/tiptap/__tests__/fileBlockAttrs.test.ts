import '../../../tiptap/extensions/__tests__/installHappyDom'
import {Editor, generateHTML, generateJSON, type JSONContent} from '@tiptap/core'
import {serverTipTapExtensions} from '../serverTipTapExtensions'

const VIDEO_ATTRS = {
  src: 'https://x.test/assets/Page/1/demo.mp4',
  name: 'demo.mp4',
  size: 4096,
  fileType: 'video/mp4'
}

const docWith = (attrs: Record<string, unknown>): JSONContent => ({
  type: 'doc',
  content: [{type: 'fileBlock', attrs}]
})

const fileBlockAttrsOf = (doc: JSONContent) => doc.content![0]!.attrs!

const roundTrip = (attrs: Record<string, unknown>) =>
  fileBlockAttrsOf(
    generateJSON(generateHTML(docWith(attrs), serverTipTapExtensions), serverTipTapExtensions)
  )

test('a video keeps its poster, aspect ratio and display mode through HTML', () => {
  const videoAttrs = {
    ...VIDEO_ATTRS,
    poster: 'https://x.test/assets/Page/1/poster.jpg',
    aspectRatio: 0.5625,
    displayMode: 'card'
  }
  const html = generateHTML(docWith(videoAttrs), serverTipTapExtensions)
  expect(html).toContain('data-display-mode="card"')
  expect(roundTrip(videoAttrs)).toMatchObject({
    poster: videoAttrs.poster,
    aspectRatio: videoAttrs.aspectRatio,
    displayMode: 'card'
  })
})

test('an aspect ratio that is not a positive number reads back as none', () => {
  ;['-1', 'Infinity', '0', 'wide'].forEach((aspectRatio) => {
    const html = `<div data-type="fileBlock" src="${VIDEO_ATTRS.src}" data-aspect-ratio="${aspectRatio}"></div>`
    expect(fileBlockAttrsOf(generateJSON(html, serverTipTapExtensions)).aspectRatio).toBeNull()
  })
})

test('a file block from before posters writes the same HTML and reads back with none', () => {
  const html = generateHTML(docWith(VIDEO_ATTRS), serverTipTapExtensions)
  expect(html).not.toContain('data-poster')
  expect(html).not.toContain('data-aspect-ratio')
  expect(html).not.toContain('data-display-mode')
  expect(roundTrip(VIDEO_ATTRS)).toMatchObject({poster: null, aspectRatio: null, displayMode: null})
})

test('a video with a poster still exports to markdown as a plain link', () => {
  const editor = new Editor({
    element: undefined,
    content: docWith({...VIDEO_ATTRS, poster: 'https://x.test/p.jpg', aspectRatio: 2}),
    extensions: serverTipTapExtensions
  })
  expect(editor.getMarkdown()).toBe(`[demo.mp4](${VIDEO_ATTRS.src})`)
  editor.destroy()
})
