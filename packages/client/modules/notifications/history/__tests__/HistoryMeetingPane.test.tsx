import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import HistoryMeetingPane from '../HistoryMeetingPane'

const mockBreakpoint = {isWide: true}

jest.mock('../../../../hooks/useBreakpoint', () => ({
  __esModule: true,
  default: () => mockBreakpoint.isWide
}))
jest.mock('../../../../components/TimelineEvent', () => ({
  __esModule: true,
  default: ({timelineEvent}: {timelineEvent: {id: string}}) => (
    <article data-timeline-event={timelineEvent.id} />
  )
}))

const makeTimelineEventRef = (id: string) =>
  Object.assign({' $fragmentSpreads': {TimelineEvent_timelineEvent: true}} as const, {id})

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  mockBreakpoint.isWide = true
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  try {
    act(() => root.unmount())
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const getRegion = () => container.querySelector('section')!

test('shows the event’s /me card in a Meeting region and nothing else', () => {
  act(() => root.render(<HistoryMeetingPane timelineEvent={makeTimelineEventRef('event1')} />))
  expect(container.innerHTML).toBe(
    '<section aria-label="Meeting" tabindex="-1" class="outline-none"><article data-timeline-event="event1"></article></section>'
  )
})

test('another event swaps in its own card', () => {
  act(() => root.render(<HistoryMeetingPane timelineEvent={makeTimelineEventRef('event1')} />))
  act(() => root.render(<HistoryMeetingPane timelineEvent={makeTimelineEventRef('event2')} />))
  const cardEventIds = Array.from(container.querySelectorAll('article')).map((card) =>
    card.getAttribute('data-timeline-event')
  )
  expect(cardEventIds).toEqual(['event2'])
})

test('below the wide layout the Meeting region takes focus when it opens', () => {
  mockBreakpoint.isWide = false
  act(() => root.render(<HistoryMeetingPane timelineEvent={makeTimelineEventRef('event1')} />))
  expect(document.activeElement).toBe(getRegion())
})

test('at the wide layout the Meeting region leaves focus where it was', () => {
  const row = document.createElement('a')
  row.href = '#event1'
  document.body.appendChild(row)
  act(() => row.focus())
  act(() => root.render(<HistoryMeetingPane timelineEvent={makeTimelineEventRef('event1')} />))
  expect(document.activeElement).toBe(row)
  row.remove()
})
