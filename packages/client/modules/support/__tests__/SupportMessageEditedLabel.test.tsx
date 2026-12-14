import '../../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import absoluteDate from '../../../utils/date/absoluteDate'
import SupportMessageEditedLabel from '../SupportMessageEditedLabel'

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

const renderLabel = (editedAt: string | null) => {
  act(() => {
    root.render(
      <TooltipProvider delayDuration={0}>
        <SupportMessageEditedLabel editedAt={editedAt} />
      </TooltipProvider>
    )
  })
}

test('a message with editedAt reads "· Edited" after its time, and its tooltip gives the edit time', async () => {
  const editedAt = '2026-12-11T10:15:00'
  renderLabel(editedAt)
  const label = container.querySelector('span')!
  expect(label.textContent).toBe(' · Edited')
  await act(async () => {
    label.dispatchEvent(new PointerEvent('pointermove', {bubbles: true}))
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  expect(document.querySelector('[role=tooltip]')?.textContent).toBe(absoluteDate(editedAt))
})

test('the edit time is reachable by keyboard: focusing the label opens its tooltip', async () => {
  const editedAt = '2026-12-11T10:15:00'
  renderLabel(editedAt)
  const label = container.querySelector('span')!
  expect(label.getAttribute('tabindex')).toBe('0')
  await act(async () => label.focus())
  expect(document.activeElement).toBe(label)
  expect(document.querySelector('[role=tooltip]')?.textContent).toBe(absoluteDate(editedAt))
})

test('a message never edited shows no label', () => {
  renderLabel(null)
  expect(container.textContent).toBe('')
})
