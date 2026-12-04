import '../../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import ScopePicker from '../ScopePicker'

const tick = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms))

const TEAMS = [
  {id: 't1', name: 'A Team'},
  {id: 't2', name: 'B Team'},
  {id: 't3', name: 'C Team'}
]

interface PickerProps {
  pickedId: string | null
  isOpen?: boolean
  shouldFocusFirstItem?: boolean
}

const onOpenChange = jest.fn()
const onPick = jest.fn()

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  onOpenChange.mockClear()
  onPick.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => {
    root.unmount()
    await tick()
  })
  container.remove()
  document.body.replaceChildren()
})

const renderPicker = async ({
  pickedId,
  isOpen = false,
  shouldFocusFirstItem = false
}: PickerProps) => {
  await act(async () =>
    root.render(
      <RadixTooltip.Provider>
        <ScopePicker
          kind='team'
          options={TEAMS}
          pickedId={pickedId}
          isOpen={isOpen}
          shouldFocusFirstItem={shouldFocusFirstItem}
          onOpenChange={onOpenChange}
          onPick={onPick}
        />
      </RadixTooltip.Provider>
    )
  )
}

const trigger = () => container.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!
const triggerLabel = () => trigger().querySelector('span.truncate')!.textContent
const clearButton = () =>
  container.querySelector<HTMLButtonElement>('button[aria-label="Show all teams"]')
const menu = () => document.querySelector<HTMLElement>('[role="menu"]')

test('the trigger reads the pick, or All teams', async () => {
  await renderPicker({pickedId: null})
  expect(triggerLabel()).toBe('All teams')
  await renderPicker({pickedId: 't3'})
  expect(triggerLabel()).toBe('C Team')
})

test('the trigger’s name starts with its kind', async () => {
  await renderPicker({pickedId: 't3'})
  const kindPrefix = trigger().querySelector('.sr-only')!
  expect(kindPrefix.textContent).toBe('Team: ')
  expect(trigger().hasAttribute('aria-label')).toBe(false)
  expect(trigger().textContent).toBe('Team: C Team')
  expect(trigger().type).toBe('button')
})

test('an X named Show all teams clears the pick, only once something is picked', async () => {
  await renderPicker({pickedId: null})
  expect(clearButton()).toBeNull()
  await renderPicker({pickedId: 't3'})
  expect(clearButton()!.type).toBe('button')
  await act(async () => clearButton()!.click())
  expect(onPick).toHaveBeenCalledTimes(1)
  expect(onPick).toHaveBeenCalledWith(null)
})

test('the X is a square outline icon button with no padding, as ReportRating’s is', async () => {
  await renderPicker({pickedId: 't3'})
  const clearButtonClassNames = clearButton()!.className.split(' ')
  expect(clearButtonClassNames).toEqual(expect.arrayContaining(['p-0', 'h-9', 'aspect-square']))
  expect(clearButtonClassNames).not.toContain('px-4')
})

test('the X hands focus to the trigger, so it never lands on the page', async () => {
  await renderPicker({pickedId: 't3'})
  await act(async () => clearButton()!.focus())
  expect(document.activeElement).toBe(clearButton())
  await act(async () => clearButton()!.click())
  expect(document.activeElement).toBe(trigger())
})

test('the X shows its name as a tooltip on focus', async () => {
  await renderPicker({pickedId: 't3'})
  await act(async () => clearButton()!.focus())
  expect(document.querySelector('[role=tooltip]')?.textContent).toBe('Show all teams')
})

test('opens and closes through isOpen', async () => {
  await renderPicker({pickedId: null, isOpen: false})
  expect(menu()).toBeNull()
  await renderPicker({pickedId: null, isOpen: true})
  await act(async () => {
    await tick(60)
  })
  expect(menu()).not.toBeNull()
  expect(trigger().getAttribute('aria-expanded')).toBe('true')
  await act(async () => {
    document.activeElement!.dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true
      }) as unknown as Event
    )
    await tick(60)
  })
  expect(onOpenChange).toHaveBeenCalledWith(false)
  await renderPicker({pickedId: null, isOpen: false})
  await act(async () => {
    await tick(60)
  })
  expect(menu()).toBeNull()
})

test('pressing Enter on the trigger asks to open', async () => {
  await renderPicker({pickedId: null})
  await act(async () => trigger().focus())
  await act(async () => {
    trigger().dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true
      }) as unknown as Event
    )
    await tick(60)
  })
  expect(onOpenChange).toHaveBeenCalledWith(true)
})

const allTeamsItem = () =>
  Array.from(document.querySelectorAll('[role="menuitemradio"]')).find(
    ({textContent}) => textContent === 'All teams'
  )

test.each([
  {focusTarget: 'All teams', shouldFocusFirstItem: true, getFocusTarget: allTeamsItem},
  {focusTarget: 'the menu', shouldFocusFirstItem: false, getFocusTarget: menu}
])('passes the first-item focus on: focus lands on $focusTarget', async (focusCase) => {
  const {shouldFocusFirstItem, getFocusTarget} = focusCase
  await renderPicker({pickedId: null, isOpen: true, shouldFocusFirstItem})
  await act(async () => {
    await tick(60)
  })
  expect(document.activeElement).toBe(getFocusTarget())
})
