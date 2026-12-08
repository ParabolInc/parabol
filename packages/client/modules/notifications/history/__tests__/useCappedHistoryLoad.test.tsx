import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import useCappedHistoryLoad from '../useCappedHistoryLoad'

const sentinelObservers: {reportVisible: () => void}[] = []

class FakeIntersectionObserver {
  constructor(callback: (entries: {intersectionRatio: number}[]) => void) {
    sentinelObservers.push({reportVisible: () => callback([{intersectionRatio: 1}])})
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

interface ProbeProps {
  hasNext: boolean
  isLoadingNext: boolean
  matchingRowCount: number
}

const loadNext = jest.fn()
let cappedLoad: ReturnType<typeof useCappedHistoryLoad>

const CappedLoadProbe = ({hasNext, isLoadingNext, matchingRowCount}: ProbeProps) => {
  cappedLoad = useCappedHistoryLoad({hasNext, isLoadingNext, loadNext}, matchingRowCount)
  return <div data-probe>{cappedLoad.sentinel}</div>
}

let root: Root
let container: HTMLElement
let shownProps: ProbeProps

beforeAll(() => {
  Object.assign(globalThis, {IntersectionObserver: FakeIntersectionObserver})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  sentinelObservers.length = 0
  loadNext.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const render = async (props: Partial<ProbeProps>) => {
  shownProps = {...shownProps, ...props}
  await act(async () => root.render(<CappedLoadProbe {...shownProps} />))
}

const isSentinelShown = () => container.querySelector('[data-probe]')!.childElementCount === 1

const reachBottom = async () => {
  await act(async () => sentinelObservers[0]!.reportVisible())
}

const loadPage = async (matchingRowCountAfter: number) => {
  await reachBottom()
  await render({isLoadingNext: true})
  await render({matchingRowCount: matchingRowCountAfter})
  await render({isLoadingNext: false})
}

beforeEach(() => {
  shownProps = {hasNext: true, isLoadingNext: false, matchingRowCount: 0}
})

test('with nothing matching, loading stops after the third page that adds nothing', async () => {
  await render({})
  expect(isSentinelShown()).toBe(true)
  await loadPage(0)
  await loadPage(0)
  expect(cappedLoad.isCapped).toBe(false)
  expect(isSentinelShown()).toBe(true)
  await loadPage(0)
  expect(loadNext.mock.calls).toEqual([[50], [50], [50]])
  expect(cappedLoad.isCapped).toBe(true)
  expect(isSentinelShown()).toBe(false)
  await reachBottom()
  expect(loadNext).toHaveBeenCalledTimes(3)
})

test('a page that adds a match starts the count again', async () => {
  await render({})
  await loadPage(0)
  await loadPage(0)
  await loadPage(1)
  await loadPage(1)
  await loadPage(1)
  expect(cappedLoad.isCapped).toBe(false)
  await loadPage(1)
  expect(cappedLoad.isCapped).toBe(true)
})

test('Look further back loads one more page and resets the count', async () => {
  await render({})
  await loadPage(0)
  await loadPage(0)
  await loadPage(0)
  expect(cappedLoad.isCapped).toBe(true)
  await act(async () => cappedLoad.lookFurtherBack())
  expect(loadNext).toHaveBeenCalledTimes(4)
  expect(loadNext).toHaveBeenLastCalledWith(50)
  expect(cappedLoad.isCapped).toBe(false)
  expect(isSentinelShown()).toBe(true)
  await render({isLoadingNext: true})
  await render({isLoadingNext: false})
  expect(cappedLoad.isCapped).toBe(false)
})

test('exhausted once there is no next page', async () => {
  await render({})
  expect(cappedLoad.isExhausted).toBe(false)
  await render({hasNext: false})
  expect(cappedLoad.isExhausted).toBe(true)
  await reachBottom()
  expect(loadNext).not.toHaveBeenCalled()
})

const capWithNothingMatching = async () => {
  await render({})
  await loadPage(0)
  await loadPage(0)
  await loadPage(0)
  expect(cappedLoad.isCapped).toBe(true)
}

test('looking further back stays on through empty pages until the cap trips again', async () => {
  await capWithNothingMatching()
  expect(cappedLoad.isLookingFurtherBack).toBe(false)
  await act(async () => cappedLoad.lookFurtherBack())
  expect(cappedLoad.isLookingFurtherBack).toBe(true)
  await render({isLoadingNext: true})
  await render({isLoadingNext: false})
  expect(cappedLoad.isLookingFurtherBack).toBe(true)
  await loadPage(0)
  expect(cappedLoad.isLookingFurtherBack).toBe(true)
  await loadPage(0)
  expect(cappedLoad.isCapped).toBe(true)
  expect(cappedLoad.isLookingFurtherBack).toBe(false)
})

test('looking further back stops once a matching row lands, and stays off if a row leaves', async () => {
  await capWithNothingMatching()
  await act(async () => cappedLoad.lookFurtherBack())
  await render({isLoadingNext: true})
  expect(cappedLoad.isLookingFurtherBack).toBe(true)
  await render({matchingRowCount: 1})
  expect(cappedLoad.isLookingFurtherBack).toBe(false)
  await render({isLoadingNext: false})
  await render({matchingRowCount: 0})
  expect(cappedLoad.isLookingFurtherBack).toBe(false)
})

test('looking further back stops once History runs out', async () => {
  await capWithNothingMatching()
  await act(async () => cappedLoad.lookFurtherBack())
  await render({isLoadingNext: true})
  await render({isLoadingNext: false, hasNext: false})
  expect(cappedLoad.isLookingFurtherBack).toBe(false)
})
