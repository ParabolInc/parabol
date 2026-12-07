import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {CALLOUT_TONE_STYLES} from '../../../../tiptap/extensions/callout/calloutToneStyles'
import Info from '../../../../ui/icons/Info'
import NotificationPaneNote from '../NotificationPaneNote'

let root: Root
let container: HTMLElement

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

test('draws the line beside a hidden icon in the plain callout look', () => {
  act(() =>
    root.render(
      <NotificationPaneNote icon={Info} className='mt-6'>
        No one can start activities on <b>Beta</b> now.
      </NotificationPaneNote>
    )
  )
  const note = container.querySelector('p')!
  expect(note.textContent).toBe('No one can start activities on Beta now.')
  expect(note.className).toContain('bg-callout-plain-fill')
  expect(note.className).toContain('mt-6')
  const icon = note.querySelector("svg[aria-hidden='true']")!
  expect(icon.getAttribute('class')).toContain(CALLOUT_TONE_STYLES.plain.iconClass)
  expect(icon.nextElementSibling!.textContent).toBe('No one can start activities on Beta now.')
})

test('wraps a long unbroken name inside the note', () => {
  act(() =>
    root.render(
      <NotificationPaneNote icon={Info}>{'Beta'.repeat(40)} is archived.</NotificationPaneNote>
    )
  )
  const noteText = container.querySelector('p > span')!
  expect(noteText.className).toContain('min-w-0')
  expect(noteText.className).toContain('wrap-break-word')
})
