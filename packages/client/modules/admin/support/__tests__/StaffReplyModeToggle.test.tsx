import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import StaffReplyModeToggle from '../StaffReplyModeToggle'

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

test('the pressed mode is announced, and switching calls back with the other mode', () => {
  const onChange = jest.fn()
  act(() => {
    root.render(<StaffReplyModeToggle mode='reply' onChange={onChange} />)
  })
  const [reply, note] = Array.from(container.querySelectorAll('button'))
  expect([reply!.textContent, reply!.getAttribute('aria-pressed')]).toEqual(['Reply', 'true'])
  expect([note!.textContent, note!.getAttribute('aria-pressed')]).toEqual([
    'Internal note',
    'false'
  ])
  act(() => note!.click())
  expect(onChange).toHaveBeenCalledWith('note')
})
