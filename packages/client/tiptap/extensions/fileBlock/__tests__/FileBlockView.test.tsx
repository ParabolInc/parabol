import type {NodeViewProps} from '@tiptap/react'
import {renderToStaticMarkup} from 'react-dom/server'
import {FileBlockView} from '../FileBlockView'

jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({authObj: {sub: 'viewer'}})
}))

beforeAll(() => {
  Object.assign(globalThis, {
    window: {location: {origin: 'https://parabol.test', host: 'parabol.test'}}
  })
})

const renderFile = (compact: boolean) => {
  const editor = {
    isEditable: false,
    on: () => {},
    off: () => {},
    extensionStorage: {fileUpload: {scopeKey: 'abc', assetScope: 'Support'}},
    storage: {imageBlock: {compact}}
  }
  const props = {
    editor,
    node: {
      attrs: {
        src: 'https://parabol.test/assets/Support/abc/assets/report.pdf',
        name: 'report.pdf',
        size: 2048,
        fileType: 'application/pdf'
      }
    },
    selected: false,
    updateAttributes: () => {}
  } as unknown as NodeViewProps
  return renderToStaticMarkup(<FileBlockView {...props} />)
}

test('a file row beside compact images is as wide as its content', () => {
  const html = renderFile(true)
  expect(html).toContain('report.pdf')
  expect(html).toContain('w-fit max-w-full')
})

test('a file row in a full-size editor still spans the editor', () => {
  expect(renderFile(false)).not.toContain('w-fit')
})
