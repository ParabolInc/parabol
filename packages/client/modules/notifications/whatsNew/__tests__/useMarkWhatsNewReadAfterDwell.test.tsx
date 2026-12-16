import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {READ_DWELL_MS} from '../../pane/useVisibleDwell'
import useMarkWhatsNewReadAfterDwell from '../useMarkWhatsNewReadAfterDwell'

const mockExecute = jest.fn()

jest.mock('../../../../mutations/useMarkWhatsNewReadMutation', () => ({
  __esModule: true,
  default: () => [(...args: unknown[]) => mockExecute(...args), false]
}))

interface Props {
  whatsNewEntry: {id: string; readAt: string | null}
}

const Probe = ({whatsNewEntry}: Props) => {
  useMarkWhatsNewReadAfterDwell(whatsNewEntry)
  return null
}

const unreadEntry = {id: 'WhatsNew:fixtureEntry', readAt: null}
const readEntry = {id: 'WhatsNew:fixtureEntry', readAt: '2026-12-08T11:00:00'}

let root: Root
let container: HTMLElement

const render = (whatsNewEntry: Props['whatsNewEntry']) => {
  act(() => root.render(<Probe whatsNewEntry={whatsNewEntry} />))
}

const advance = (ms: number) => {
  act(() => {
    jest.advanceTimersByTime(ms)
  })
}

beforeEach(() => {
  jest.useFakeTimers()
  mockExecute.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  jest.useRealTimers()
})

test('marks an unread entry read after the dwell', () => {
  render(unreadEntry)
  advance(READ_DWELL_MS - 1)
  expect(mockExecute).not.toHaveBeenCalled()
  advance(1)
  expect(mockExecute).toHaveBeenCalledTimes(1)
  expect(mockExecute).toHaveBeenCalledWith({variables: {entryId: 'WhatsNew:fixtureEntry'}})
})

test('a read entry is never sent', () => {
  render(readEntry)
  advance(READ_DWELL_MS * 10)
  expect(mockExecute).not.toHaveBeenCalled()
})

test('sends once per entry', () => {
  render(unreadEntry)
  advance(READ_DWELL_MS)
  render({...unreadEntry})
  advance(READ_DWELL_MS * 10)
  render(readEntry)
  render(unreadEntry)
  advance(READ_DWELL_MS * 10)
  expect(mockExecute).toHaveBeenCalledTimes(1)
  render({id: 'WhatsNew:otherEntry', readAt: null})
  advance(READ_DWELL_MS)
  expect(mockExecute).toHaveBeenCalledTimes(2)
  expect(mockExecute).toHaveBeenLastCalledWith({variables: {entryId: 'WhatsNew:otherEntry'}})
})
