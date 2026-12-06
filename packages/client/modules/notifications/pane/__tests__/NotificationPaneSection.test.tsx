import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationPaneSection from '../NotificationPaneSection'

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

test('names its contents with a heading', () => {
  act(() =>
    root.render(
      <NotificationPaneSection label='Meeting'>
        <div>Meeting card</div>
      </NotificationPaneSection>
    )
  )
  const section = container.querySelector('section')!
  const heading = section.querySelector('h3')!
  expect(heading.textContent).toBe('Meeting')
  expect(heading.id).not.toBe('')
  expect(section.getAttribute('aria-labelledby')).toBe(heading.id)
  expect(heading.className).toContain('uppercase')
  expect(heading.className).toContain('text-fg-muted')
  expect(heading.className).not.toContain('px-4')
  expect(heading.className).not.toContain('pt-2')
  expect(heading.className).not.toContain('pb-1')
  expect(heading.nextElementSibling!.textContent).toBe('Meeting card')
})

test('wraps a long unbroken email in its label', () => {
  const longEmail = 'n12-longemailrequesterwithanunbrokenaddressthatkeepsonrunning@example.org'
  act(() =>
    root.render(
      <NotificationPaneSection label={`Which teams should ${longEmail} join?`}>
        <div>Team picker</div>
      </NotificationPaneSection>
    )
  )
  const heading = container.querySelector('h3')!
  expect(heading.textContent).toBe(`Which teams should ${longEmail} join?`)
  expect(heading.className.split(' ')).toContain('wrap-break-word')
})
