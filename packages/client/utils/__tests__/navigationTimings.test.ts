import type {ReportedRoute} from '../../shared/reportedRoutes'

const sendBeacon = jest.fn((_url: string, _body: Blob) => true)
const meetingRoute: ReportedRoute = '/meet/:meetingId/*'
const QUIET_MS = 400
const FLUSH_DELAY_MS = 5_000

// the tracer keeps the navigation in progress in module state, so each test needs a fresh copy
const loadTracer = () => {
  jest.resetModules()
  Object.defineProperty(globalThis, 'window', {
    value: {addEventListener: () => {}},
    configurable: true
  })
  Object.defineProperty(globalThis, 'document', {
    value: {body: {}, visibilityState: 'visible'},
    configurable: true
  })
  Object.defineProperty(globalThis, 'navigator', {value: {sendBeacon}, configurable: true})
  Object.defineProperty(globalThis, 'MutationObserver', {
    value: class {
      observe() {}
      disconnect() {}
    },
    configurable: true
  })
  return import('../navigationTimings')
}

const readSentNavigations = async () => {
  const batches = await Promise.all(
    sendBeacon.mock.calls.map(async ([, body]) => JSON.parse(await body.text()))
  )
  return batches.flatMap(({navigations}) => navigations)
}

beforeEach(() => {
  jest.useFakeTimers({doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate']})
  sendBeacon.mockClear()
})
afterEach(() => {
  jest.useRealTimers()
})

test('a navigation lasts until the router has rendered its route, however long the page stays the same', async () => {
  const {startNavigation, noteRouteResolved} = await loadTracer()
  startNavigation('/meetings')
  startNavigation(meetingRoute)
  // a meeting's loader joins and loads its code before it renders, sending no query and leaving the old page up
  jest.advanceTimersByTime(QUIET_MS + FLUSH_DELAY_MS)
  expect(sendBeacon).not.toHaveBeenCalled()
  noteRouteResolved()
  jest.advanceTimersByTime(QUIET_MS + FLUSH_DELAY_MS)
  expect(await readSentNavigations()).toEqual([
    expect.objectContaining({
      route: meetingRoute,
      kind: 'navigate',
      durationMs: QUIET_MS + FLUSH_DELAY_MS
    })
  ])
})

test('a page load whose route renders after its first five seconds is timed to the render', async () => {
  const {startNavigation, noteRouteResolved} = await loadTracer()
  startNavigation(meetingRoute)
  // with its socket blocked, a meeting waits five seconds for an acknowledgement before it asks for its data
  jest.advanceTimersByTime(6_000)
  const renderedAt = performance.now()
  noteRouteResolved()
  jest.advanceTimersByTime(QUIET_MS + FLUSH_DELAY_MS)
  expect(await readSentNavigations()).toEqual([
    expect.objectContaining({route: meetingRoute, kind: 'load', durationMs: Math.round(renderedAt)})
  ])
})
