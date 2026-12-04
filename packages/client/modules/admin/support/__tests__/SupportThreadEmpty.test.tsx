import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import SupportThreadEmpty from '../SupportThreadEmpty'

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

test('asks staff to pick a conversation, centred in the thread column', () => {
  act(() => root.render(<SupportThreadEmpty />))
  expect(container.innerHTML).toBe(
    '<div class="flex h-full items-center justify-center p-6 text-center text-fg-secondary">' +
      'Pick a conversation to read it.' +
      '</div>'
  )
})
