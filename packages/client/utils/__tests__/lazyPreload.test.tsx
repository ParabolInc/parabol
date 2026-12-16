import {Window} from 'happy-dom'
import {Suspense, startTransition, useEffect} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import lazyPreload, {type LazyPreload} from '../lazyPreload'

const happyWindow = new Window({url: 'https://parabol.test/'})
const tick = () => new Promise((resolve) => setTimeout(resolve, 10))
let root: Root
let container: HTMLElement
let mountCount = 0

const Label = (props: {text: string}) => {
  useEffect(() => {
    mountCount++
  }, [])
  return <span>{props.text}</span>
}

const waitForText = async (text: string) => {
  for (let i = 0; i < 100 && container.textContent !== text; i++) await tick()
  return container.textContent
}

beforeAll(() => {
  Object.assign(globalThis, {window: happyWindow, document: happyWindow.document})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mountCount = 0
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  root.unmount()
  container.remove()
})

const renderLabel = (LazyLabel: LazyPreload<typeof Label>, text: string) =>
  root.render(
    <Suspense fallback='loading'>
      <LazyLabel text={text} />
    </Suspense>
  )

test('a lazy component first shown in a transition keeps its state when it renders again', async () => {
  const LazyLabel = lazyPreload(() => Promise.resolve({default: Label}))
  startTransition(() => renderLabel(LazyLabel, 'first'))
  expect(await waitForText('first')).toBe('first')
  renderLabel(LazyLabel, 'second')
  expect(await waitForText('second')).toBe('second')
  expect(mountCount).toBe(1)
})

test('a lazy component first shown outside a transition keeps its state when it renders again', async () => {
  const LazyLabel = lazyPreload(() => Promise.resolve({default: Label}))
  renderLabel(LazyLabel, 'first')
  expect(await waitForText('first')).toBe('first')
  renderLabel(LazyLabel, 'second')
  expect(await waitForText('second')).toBe('second')
  expect(mountCount).toBe(1)
})

test('a preloaded lazy component renders without showing its fallback', async () => {
  const LazyLabel = lazyPreload(() => Promise.resolve({default: Label}))
  await LazyLabel.preload()
  renderLabel(LazyLabel, 'first')
  await tick()
  expect(container.textContent).toBe('first')
})
