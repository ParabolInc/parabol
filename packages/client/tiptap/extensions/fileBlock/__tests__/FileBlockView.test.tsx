import '../../__tests__/installHappyDom'
import type {NodeViewProps} from '@tiptap/react'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {FileBlockView} from '../FileBlockView'

jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({authObj: {sub: 'viewer'}})
}))

const FILE_SRC = 'https://parabol.test/assets/Support/abc/assets/report.pdf'

let root: Root
let container: HTMLElement
let fetchSpy: jest.Mock

const render = async (compact: boolean) => {
  const editor = {
    isEditable: false,
    on: () => {},
    off: () => {},
    extensionStorage: {fileUpload: {scopeKey: 'abc', assetScope: 'Support'}},
    storage: {imageBlock: {compact}}
  }
  const props = {
    editor,
    node: {attrs: {src: FILE_SRC, name: 'report.pdf', size: 2048, fileType: 'application/pdf'}},
    selected: false,
    updateAttributes: () => {}
  } as unknown as NodeViewProps
  await act(async () => root.render(<FileBlockView {...props} />))
}

const getClickTarget = () => container.querySelector<HTMLElement>('[contenteditable="false"]')!

const clickTarget = async () => {
  await act(async () => {
    getClickTarget().click()
  })
}

beforeEach(() => {
  fetchSpy = jest.fn(() => new Promise(() => {}))
  Object.assign(globalThis, {fetch: fetchSpy})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

test('with compact images, the part of a file row that downloads on click is only as wide as the row', async () => {
  await render(true)
  const target = getClickTarget()
  expect(target.textContent).toContain('report.pdf')
  expect(target.classList.contains('w-fit')).toBe(true)
  expect(target.classList.contains('max-w-full')).toBe(true)
  expect(target.classList.contains('mb-1')).toBe(true)
  await clickTarget()
  expect(fetchSpy).toHaveBeenCalledWith(FILE_SRC)
})

test('in a full-size editor, a file row still spans the editor', async () => {
  await render(false)
  expect(getClickTarget().classList.contains('w-fit')).toBe(false)
  expect(getClickTarget().classList.contains('mb-1')).toBe(false)
  await clickTarget()
  expect(fetchSpy).toHaveBeenCalledWith(FILE_SRC)
})
