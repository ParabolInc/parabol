import {Window} from 'happy-dom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import useRememberedFlag from '../useRememberedFlag'

const happyWindow = new Window({url: 'https://parabol.test/'})
const STORAGE_KEY = 'isExampleEnabled'
let root: Root
let container: HTMLElement

const Probe = ({answer}: {answer: boolean | null}) => {
  const isEnabled = useRememberedFlag(STORAGE_KEY, answer)
  return <span data-is-enabled={String(isEnabled)} />
}

const render = (answer: boolean | null) =>
  act(() => {
    root.render(<Probe answer={answer} />)
  })

const shownAnswer = () => container.querySelector<HTMLElement>('span')?.dataset.isEnabled

const storedAnswer = () => {
  const raw = window.localStorage.getItem(STORAGE_KEY)
  return raw === null ? null : (JSON.parse(raw) as {v: boolean}).v
}

beforeAll(() => {
  Object.assign(globalThis, {
    window: happyWindow,
    document: happyWindow.document,
    self: happyWindow,
    localStorage: happyWindow.localStorage,
    IS_REACT_ACT_ENVIRONMENT: true
  })
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  window.localStorage.clear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

test('returns an answer and stores it', () => {
  render(true)
  expect(shownAnswer()).toBe('true')
  expect(storedAnswer()).toBe(true)
})

test('stores a false answer too, replacing an earlier true one', () => {
  render(true)
  render(false)
  expect(shownAnswer()).toBe('false')
  expect(storedAnswer()).toBe(false)
})

test('returns the stored answer while there is none, and leaves it stored', () => {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({v: true}))
  render(null)
  expect(shownAnswer()).toBe('true')
  expect(storedAnswer()).toBe(true)
})

test('returns false while there is no answer and nothing stored', () => {
  render(null)
  expect(shownAnswer()).toBe('false')
  expect(storedAnswer()).toBeNull()
})

test('goes from the stored answer to the real one once it arrives', () => {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({v: true}))
  render(null)
  expect(shownAnswer()).toBe('true')
  render(false)
  expect(shownAnswer()).toBe('false')
  expect(storedAnswer()).toBe(false)
})
