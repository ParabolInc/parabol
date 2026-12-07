import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import InboxFilteredBy from '../InboxFilteredBy'

const onClear = jest.fn()

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  onClear.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

test('names the filters and clears them', async () => {
  await act(async () =>
    root.render(<InboxFilteredBy label='Filtered by “Ana”' onClear={onClear} />)
  )
  expect(container.textContent).toBe('Filtered by “Ana”Clear')
  const clearButton = container.querySelector('button')!
  expect(clearButton.textContent).toBe('Clear')
  expect(clearButton.type).toBe('button')
  expect(clearButton.className).toContain('text-accent-strong')
  expect(container.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  await act(async () => clearButton.click())
  expect(onClear).toHaveBeenCalledTimes(1)
})
