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

const render = async (compact: boolean, name = 'report.pdf') => {
  const editor = {
    isEditable: false,
    on: () => {},
    off: () => {},
    extensionStorage: {fileUpload: {scopeKey: 'abc', assetScope: 'Support'}},
    storage: {imageBlock: {compact}}
  }
  const props = {
    editor,
    node: {attrs: {src: FILE_SRC, name, size: 2048, fileType: 'application/pdf'}},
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

test('a compact file row has a hairline edge, so it stands apart from a light page', async () => {
  await render(true)
  const compactRow = getClickTarget().firstElementChild!
  expect(compactRow.classList.contains('border')).toBe(true)
  expect(compactRow.classList.contains('border-hairline')).toBe(true)
})

test('a full-size file row keeps no edge', async () => {
  await render(false)
  expect(getClickTarget().firstElementChild!.classList.contains('border')).toBe(false)
})

test('with compact images, a long file name is cut short with an ellipsis and kept whole on hover', async () => {
  const longName = `${'customer-session-export-'.repeat(8)}final.har`
  await render(true, longName)
  const nameLabel = Array.from(getClickTarget().querySelectorAll('span')).find(
    ({textContent}) => textContent === longName
  )!
  expect(nameLabel.classList.contains('truncate')).toBe(true)
  expect(nameLabel.title).toBe(longName)
  expect(nameLabel.parentElement!.classList.contains('min-w-0')).toBe(true)
  const sizeLabel = nameLabel.nextElementSibling!
  expect(sizeLabel.classList.contains('shrink-0')).toBe(true)
})

test('in a full-size editor, a file name is laid out as before', async () => {
  await render(false)
  const nameLabel = Array.from(getClickTarget().querySelectorAll('span')).find(
    ({textContent}) => textContent === 'report.pdf'
  )!
  expect(nameLabel.className).toBe('mr-2')
  expect(nameLabel.hasAttribute('title')).toBe(false)
})

const selectedRowClass = 'group-[.ProseMirror-selectednode]:bg-surface-hover'

test('a read-only compact file row never looks selected, since a message opens with its first row selected', async () => {
  await render(true)
  expect(getClickTarget().firstElementChild!.classList.contains(selectedRowClass)).toBe(false)
})

test('a file row in a full-size editor still shows when it is selected', async () => {
  await render(false)
  expect(getClickTarget().firstElementChild!.classList.contains(selectedRowClass)).toBe(true)
})
