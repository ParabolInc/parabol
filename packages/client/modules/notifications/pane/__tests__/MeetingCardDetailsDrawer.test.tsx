import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import MeetingCardDetailsDrawer from '../MeetingCardDetailsDrawer'

let root: Root
let container: HTMLElement
let isWideScreen = true

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
  window.matchMedia = ((query: string) => ({
    matches: isWideScreen,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {}
  })) as unknown as typeof window.matchMedia
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  isWideScreen = true
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const renderDrawer = () =>
  act(() =>
    root.render(
      <MeetingCardDetailsDrawer card={<div>Meeting card</div>} summary='3 of 5 ready'>
        <p>Details</p>
      </MeetingCardDetailsDrawer>
    )
  )

const toggle = () => container.querySelector('button')!
const panel = () => document.getElementById(toggle().getAttribute('aria-controls')!)!

test('opens on a wide screen and closes from its summary row', () => {
  renderDrawer()
  expect(toggle().getAttribute('aria-expanded')).toBe('true')
  expect(panel().hasAttribute('inert')).toBe(false)
  expect(panel().textContent).toBe('Details')
  act(() => toggle().click())
  expect(toggle().getAttribute('aria-expanded')).toBe('false')
  expect(toggle().textContent).toBe('3 of 5 readyShow details')
  expect(panel().hasAttribute('inert')).toBe(true)
})

test('starts closed on a phone so the actions stay in view', () => {
  isWideScreen = false
  renderDrawer()
  expect(toggle().getAttribute('aria-expanded')).toBe('false')
  act(() => toggle().click())
  expect(toggle().getAttribute('aria-expanded')).toBe('true')
})
