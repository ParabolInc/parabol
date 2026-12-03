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

const renderToggle = (onChange = jest.fn()) => {
  act(() => {
    root.render(<StaffReplyModeToggle mode='reply' onChange={onChange} />)
  })
  const tablist = container.querySelector('[role="tablist"]')!
  const [reply, note] = Array.from(tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
  return {reply: reply!, note: note!}
}

const pressKey = (target: HTMLElement, key: string) =>
  act(() => {
    target.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true}))
  })

test('the selected mode is the selected tab, and choosing the other calls back with it', () => {
  const onChange = jest.fn()
  const {reply, note} = renderToggle(onChange)
  expect([reply.textContent, reply.getAttribute('aria-selected'), reply.tabIndex]).toEqual([
    'Reply',
    'true',
    0
  ])
  expect([note.textContent, note.getAttribute('aria-selected'), note.tabIndex]).toEqual([
    'Internal note',
    'false',
    -1
  ])
  expect(reply.className).toContain('aria-selected:border-accent-active')
  act(() => note.click())
  expect(onChange).toHaveBeenCalledWith('note')
})

test('ArrowRight and ArrowLeft move focus between the tabs without choosing one', () => {
  const onChange = jest.fn()
  const {reply, note} = renderToggle(onChange)
  act(() => reply.focus())
  pressKey(reply, 'ArrowRight')
  expect(document.activeElement).toBe(note)
  pressKey(note, 'ArrowLeft')
  expect(document.activeElement).toBe(reply)
  expect(onChange).not.toHaveBeenCalled()
})
