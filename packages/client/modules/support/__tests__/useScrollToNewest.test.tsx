import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import useScrollToNewest from '../useScrollToNewest'

const visibleHeight = 100
let contentHeight: number
let regionScrollTop: number
let isScrollClamped = false
let region: HTMLDivElement | null
let scrollToNewest: () => void

const giveRegionGeometry = (element: HTMLDivElement) => {
  Object.defineProperties(element, {
    scrollHeight: {configurable: true, get: () => contentHeight},
    clientHeight: {configurable: true, get: () => visibleHeight},
    scrollTop: {
      configurable: true,
      get: () => regionScrollTop,
      set: (scrollTop: number) => {
        regionScrollTop = isScrollClamped
          ? Math.min(scrollTop, contentHeight - visibleHeight)
          : scrollTop
      }
    }
  })
}

interface Props {
  resetKey: string
  followKey: string
}

const ScrollProbe = ({resetKey, followKey}: Props) => {
  const newestScroller = useScrollToNewest(resetKey, followKey)
  scrollToNewest = newestScroller.scrollToNewest
  return (
    <div
      ref={(element) => {
        if (element) giveRegionGeometry(element)
        region = element
        newestScroller.regionRef.current = element
      }}
    >
      <img alt='' />
    </div>
  )
}

let root: Root
let container: HTMLElement

const render = (props: Props) => {
  act(() => root.render(<ScrollProbe {...props} />))
}

const scrollRegionTo = (scrollTop: number) => {
  regionScrollTop = scrollTop
  act(() => {
    region!.dispatchEvent(new Event('scroll'))
  })
}

const loadImage = () => {
  act(() => {
    region!.querySelector('img')!.dispatchEvent(new Event('load'))
  })
}

beforeEach(() => {
  contentHeight = 500
  regionScrollTop = 0
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

test('opens at the newest message', () => {
  render({resetKey: 'supportThread:open', followKey: 'm1'})
  expect(regionScrollTop).toBe(500)
  scrollRegionTo(0)
  contentHeight = 800
  render({resetKey: 'supportThread:other', followKey: 'm9'})
  expect(regionScrollTop).toBe(800)
})

test('follows a new message only while at the bottom', () => {
  render({resetKey: 'supportThread:open', followKey: 'm1'})
  contentHeight = 600
  render({resetKey: 'supportThread:open', followKey: 'm2'})
  expect(regionScrollTop).toBe(600)
  scrollRegionTo(100)
  contentHeight = 700
  render({resetKey: 'supportThread:open', followKey: 'm3'})
  expect(regionScrollTop).toBe(100)
  scrollRegionTo(590)
  contentHeight = 800
  render({resetKey: 'supportThread:open', followKey: 'm4'})
  expect(regionScrollTop).toBe(800)
})

test('a render that changes nothing leaves the reader where they are', () => {
  render({resetKey: 'supportThread:open', followKey: 'm1'})
  scrollRegionTo(100)
  render({resetKey: 'supportThread:open', followKey: 'm1'})
  expect(regionScrollTop).toBe(100)
})

test('scrolling to the newest on demand resumes following', () => {
  render({resetKey: 'supportThread:open', followKey: 'm1'})
  scrollRegionTo(0)
  contentHeight = 600
  act(() => scrollToNewest())
  expect(regionScrollTop).toBe(600)
  contentHeight = 700
  render({resetKey: 'supportThread:open', followKey: 'm2'})
  expect(regionScrollTop).toBe(700)
})

test('stays at the newest message when an image loads and makes the thread taller', () => {
  render({resetKey: 'supportThread:open', followKey: 'm1'})
  expect(regionScrollTop).toBe(500)
  contentHeight = 740
  loadImage()
  expect(regionScrollTop).toBe(740)
  contentHeight = 900
  loadImage()
  expect(regionScrollTop).toBe(900)
})

test('does not jump to the newest message when an image loads after the reader scrolled up', () => {
  render({resetKey: 'supportThread:open', followKey: 'm1'})
  scrollRegionTo(100)
  contentHeight = 740
  loadImage()
  expect(regionScrollTop).toBe(100)
})

describe('when the thread grows without loading an image', () => {
  const resizeCallbacks: (() => void)[] = []
  const observedElements: Element[] = []
  const ResizeObserverBefore = globalThis.ResizeObserver
  beforeEach(() => {
    resizeCallbacks.length = 0
    observedElements.length = 0
    globalThis.ResizeObserver = class {
      constructor(callback: () => void) {
        resizeCallbacks.push(callback)
      }
      observe(element: Element) {
        observedElements.push(element)
      }
      unobserve() {}
      disconnect() {
        resizeCallbacks.length = 0
      }
    } as unknown as typeof ResizeObserver
  })
  afterEach(() => {
    globalThis.ResizeObserver = ResizeObserverBefore
    isScrollClamped = false
  })
  const growThread = (height: number) => {
    contentHeight = height
    act(() => resizeCallbacks.forEach((callback) => callback()))
  }

  test('stays at the newest message as a new message finishes drawing, such as a file row', () => {
    render({resetKey: 'supportThread:open', followKey: 'm1'})
    expect(observedElements).toContain(region!.firstElementChild)
    growThread(640)
    expect(regionScrollTop).toBe(640)
  })

  test('leaves a reader who scrolled up where they are', () => {
    render({resetKey: 'supportThread:open', followKey: 'm1'})
    scrollRegionTo(100)
    growThread(640)
    expect(regionScrollTop).toBe(100)
  })

  test('the scroll the browser reports late, after the thread grew, does not count as the reader scrolling up', () => {
    isScrollClamped = true
    render({resetKey: 'supportThread:open', followKey: 'm1'})
    expect(regionScrollTop).toBe(400)
    contentHeight = 540
    act(() => {
      region!.dispatchEvent(new Event('scroll'))
    })
    growThread(580)
    expect(regionScrollTop).toBe(480)
    scrollRegionTo(200)
    growThread(620)
    expect(regionScrollTop).toBe(200)
  })
})
