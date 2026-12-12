import '../../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import SupportInternalNoteFrame from '../SupportInternalNoteFrame'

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

test('an internal note says only staff see it, and who wrote it when', () => {
  act(() => {
    root.render(
      <SupportInternalNoteFrame
        authorName='Maya'
        createdAt={new Date(2026, 10, 30, 14, 40).toISOString()}
        editedAt={null}
      >
        note text
      </SupportInternalNoteFrame>
    )
  })
  expect(container.textContent).toContain('Internal note · only staff see this:')
  expect(container.textContent).toContain('note text')
  expect(container.textContent).toContain('Maya · 2:40 PM')
})

test('an internal note shows "· Edited" in its footer', () => {
  act(() => {
    root.render(
      <TooltipProvider>
        <SupportInternalNoteFrame
          authorName='Maya'
          createdAt={new Date(2026, 10, 30, 14, 40).toISOString()}
          editedAt={new Date(2026, 10, 30, 15, 5).toISOString()}
        >
          note text
        </SupportInternalNoteFrame>
      </TooltipProvider>
    )
  })
  expect(container.textContent).toContain('Maya · 2:40 PM · Edited')
})
