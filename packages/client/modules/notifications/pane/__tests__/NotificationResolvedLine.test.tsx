import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationResolvedLine from '../NotificationResolvedLine'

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

test('wraps a long unbroken email beside its icon', () => {
  const longEmail = 'n12-longemailrequesterwithanunbrokenaddressthatkeepsonrunning@example.org'
  act(() => root.render(<NotificationResolvedLine label={`${longEmail} joined N8 Team 3`} />))
  const resolvedLine = container.querySelector('[role=status]')!
  expect(resolvedLine.textContent).toBe(`${longEmail} joined N8 Team 3`)
  const icon = resolvedLine.querySelector("svg[aria-hidden='true']")!
  expect(icon.getAttribute('class')!.split(' ')).toContain('shrink-0')
  const lineText = icon.nextElementSibling!
  expect(lineText.textContent).toBe(`${longEmail} joined N8 Team 3`)
  expect(lineText.className.split(' ')).toEqual(
    expect.arrayContaining(['wrap-break-word', 'min-w-0'])
  )
})
