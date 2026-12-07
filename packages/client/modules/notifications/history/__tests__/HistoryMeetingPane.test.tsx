import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import HistoryMeetingPane from '../HistoryMeetingPane'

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

test('shows the event’s /me card and nothing else', () => {
  act(() => root.render(<HistoryMeetingPane timelineEvent={makeTimelineEventRef('event1')} />))
  expect(container.innerHTML).toBe('<article data-timeline-event="event1"></article>')
})

test('another event swaps in its own card', () => {
  act(() => root.render(<HistoryMeetingPane timelineEvent={makeTimelineEventRef('event1')} />))
  act(() => root.render(<HistoryMeetingPane timelineEvent={makeTimelineEventRef('event2')} />))
  const cardEventIds = Array.from(container.querySelectorAll('article')).map((card) =>
    card.getAttribute('data-timeline-event')
  )
  expect(cardEventIds).toEqual(['event2'])
})
