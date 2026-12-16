import '../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {act, createRef} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import InboxFilterToggle from '../InboxFilterToggle'

const onToggle = jest.fn()
const panelId = 'inbox-filter-panel'

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  onToggle.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const toggleRef = createRef<HTMLButtonElement>()

const renderToggle = async (isOpen: boolean, isFiltered: boolean) => {
  await act(async () =>
    root.render(
      <RadixTooltip.Provider>
        <InboxFilterToggle
          isOpen={isOpen}
          isFiltered={isFiltered}
          panelId={panelId}
          toggleRef={toggleRef}
          onToggle={onToggle}
        />
      </RadixTooltip.Provider>
    )
  )
  return container.querySelector('button')!
}

const getDot = () => container.querySelector('button > span[aria-hidden]')

test('a button named Search and filter the New tab that says whether its panel is open', async () => {
  const closedToggle = await renderToggle(false, false)
  expect(closedToggle.getAttribute('aria-label')).toBe('Search and filter the New tab')
  expect(closedToggle.type).toBe('button')
  expect(closedToggle.getAttribute('aria-expanded')).toBe('false')
  expect(closedToggle.hasAttribute('aria-controls')).toBe(false)
  const openToggle = await renderToggle(true, false)
  expect(openToggle.getAttribute('aria-expanded')).toBe('true')
  expect(openToggle.getAttribute('aria-controls')).toBe(panelId)
  expect(toggleRef.current).toBe(openToggle)
})

test('calls onToggle when pressed', async () => {
  const toggle = await renderToggle(false, false)
  await act(async () => toggle.click())
  expect(onToggle).toHaveBeenCalledTimes(1)
})

test('filled while open, even while it has focus or is pressed', async () => {
  const closedToggle = await renderToggle(false, false)
  expect(closedToggle.className.split(' ')).not.toContain('bg-surface-selected')
  expect(closedToggle.className.split(' ')).toContain('text-fg-secondary')
  const openToggle = await renderToggle(true, false)
  act(() => openToggle.focus())
  expect(document.activeElement).toBe(openToggle)
  const openClassNames = openToggle.className.split(' ')
  expect(openClassNames).toEqual(
    expect.arrayContaining([
      'bg-surface-selected',
      'text-fg-selected',
      'hover:bg-surface-selected',
      'focus:bg-surface-selected',
      'active:bg-surface-selected'
    ])
  )
  expect(openClassNames).not.toEqual(
    expect.arrayContaining([expect.stringMatching(/^(hover:|focus:|active:)?bg-surface-hover$/)])
  )
  expect(openClassNames).not.toContain('text-fg-secondary')
})

test('shows the dot only while closed and filtered', async () => {
  await renderToggle(false, true)
  const dot = getDot()!
  expect(dot.getAttribute('aria-hidden')).toBe('true')
  expect(dot.className.split(' ')).toEqual(
    expect.arrayContaining(['bg-accent-active', 'ring-2', 'ring-surface-card'])
  )
  await renderToggle(true, true)
  expect(getDot()).toBeNull()
  await renderToggle(false, false)
  expect(getDot()).toBeNull()
})

test('shows Search and filter as its tooltip on focus', async () => {
  const toggle = await renderToggle(false, false)
  await act(async () => toggle.focus())
  expect(document.querySelector('[role=tooltip]')?.textContent).toBe('Search and filter')
})

test('keeps its name when the dot shows', async () => {
  const toggle = await renderToggle(false, true)
  expect(toggle.getAttribute('aria-label')).toBe('Search and filter the New tab')
  expect(toggle.textContent).toBe('')
})
