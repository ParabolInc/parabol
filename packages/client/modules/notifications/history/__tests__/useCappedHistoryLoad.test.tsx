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
  matchingRowIds: readonly string[]
}

const loadNext = jest.fn()
let cappedLoad: ReturnType<typeof useCappedHistoryLoad>

const CappedLoadProbe = ({hasNext, isLoadingNext, matchingRowIds}: ProbeProps) => {
  cappedLoad = useCappedHistoryLoad(
    {hasNext, isLoadingNext, loadNext},
    matchingRowIds.map((id) => ({id}))
  )
  return <div data-probe>{cappedLoad.sentinel}</div>
}

const olderRowIds = (count: number) => Array.from({length: count}, (_, index) => `older${index}`)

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
  shownProps = {hasNext: true, isLoadingNext: false, matchingRowIds: []}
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

const loadPage = async (matchingRowCountAfter: number) => {
  await act(async () => sentinelObservers[0]!.reportVisible())
  await render({isLoadingNext: true})
  await render({matchingRowIds: olderRowIds(matchingRowCountAfter)})
  await render({isLoadingNext: false})
}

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
