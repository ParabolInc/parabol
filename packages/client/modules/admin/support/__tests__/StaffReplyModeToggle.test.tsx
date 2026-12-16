import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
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

const LOCKED_COPY = 'Remove the attachments to switch. Notes and replies keep their files apart.'

const renderToggle = (
  onChange = jest.fn(),
  {
    disabled = false,
    isLockedByAttachments = false
  }: {disabled?: boolean; isLockedByAttachments?: boolean} = {}
) => {
  act(() => {
    root.render(
      <TooltipProvider delayDuration={0}>
        <StaffReplyModeToggle
          mode='reply'
          onChange={onChange}
          disabled={disabled}
          isLockedByAttachments={isLockedByAttachments}
        />
      </TooltipProvider>
    )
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

const hoverSwitch = () =>
  act(async () => {
    const tablist = container.querySelector('[role="tablist"]')!
    tablist.dispatchEvent(new PointerEvent('pointermove', {bubbles: true, pointerType: 'mouse'}))
    await new Promise((resolve) => setTimeout(resolve))
  })

const tooltipText = () => document.querySelector('[role="tooltip"]')?.textContent ?? null

const getDescription = (element: Element) =>
  (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent)
    .join(' ')

const switchWrapper = () => container.querySelector('[role="tablist"]')!.parentElement!

test('while the box holds attachments, both tabs are off and hovering the switch says why', async () => {
  const onChange = jest.fn()
  const {reply, note} = renderToggle(onChange, {isLockedByAttachments: true})
  expect([reply.disabled, note.disabled]).toEqual([true, true])
  act(() => note.click())
  expect(onChange).not.toHaveBeenCalled()
  await hoverSwitch()
  expect(tooltipText()).toBe(LOCKED_COPY)
})

test('while locked, a keyboard user can reach the switch and hear why it is locked', async () => {
  renderToggle(jest.fn(), {isLockedByAttachments: true})
  const tablist = container.querySelector('[role="tablist"]')!
  const wrapper = switchWrapper()
  expect(getDescription(wrapper)).toBe(LOCKED_COPY)
  expect(tablist.hasAttribute('aria-describedby')).toBe(false)
  expect(container.querySelectorAll('[aria-describedby]')).toHaveLength(1)
  expect(wrapper.tabIndex).toBe(0)
  await act(async () => wrapper.focus())
  expect(document.activeElement).toBe(wrapper)
  expect(tooltipText()).toBe(LOCKED_COPY)
})

test('a switch held only by a waiting send is off without the attachments explanation', async () => {
  const {reply, note} = renderToggle(jest.fn(), {disabled: true})
  expect([reply.disabled, note.disabled]).toEqual([true, true])
  expect(switchWrapper().hasAttribute('tabindex')).toBe(false)
  expect(container.querySelector('[role="tablist"]')!.hasAttribute('aria-describedby')).toBe(false)
  await hoverSwitch()
  expect(document.body.textContent).not.toContain(LOCKED_COPY)
})

test('an unlocked switch shows no explanation on hover and adds no tab stop', async () => {
  const {reply, note} = renderToggle()
  expect([reply.disabled, note.disabled]).toEqual([false, false])
  expect(switchWrapper().hasAttribute('tabindex')).toBe(false)
  await hoverSwitch()
  expect(document.body.textContent).not.toContain(LOCKED_COPY)
})
