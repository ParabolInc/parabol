import {renderToStaticMarkup} from 'react-dom/server'
import type {CheckInMeetingRecap_meeting$key} from '../../__generated__/CheckInMeetingRecap_meeting.graphql'
import CheckInMeetingRecap from '../CheckInMeetingRecap'

let mockMeeting: object

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockMeeting
}))

const meeting = {
  createdAt: '2026-12-01T10:00:00',
  endedAt: '2026-12-01T11:30:00',
  autoEndsAt: null,
  agendaItemCount: 1,
  commentCount: 0,
  taskCount: 2
}

const renderRecap = (overrides: object = {}) => {
  mockMeeting = {...meeting, ...overrides}
  return renderToStaticMarkup(
    <CheckInMeetingRecap meeting={{} as unknown as CheckInMeetingRecap_meeting$key} />
  )
}

test('a check-in says how long it lasted', () => {
  expect(renderRecap()).toBe(
    'It lasted 1 hour, 30 minutes and generated <span class="font-semibold">2 tasks</span>, <span class="font-semibold">1 agenda item</span> and <span class="font-semibold">0 comments.</span>'
  )
})

test('a check-in a person ended before its date still says how long it lasted', () => {
  const html = renderRecap({autoEndsAt: '2026-12-02T09:00:00', endedAt: '2026-12-01T11:30:00'})
  expect(html).toBe(renderRecap())
})

test('a check-in Parabol ended gives its totals without a duration', () => {
  const html = renderRecap({
    createdAt: '2026-12-01T10:00:00',
    autoEndsAt: '2026-12-10T09:00:00',
    endedAt: '2026-12-10T09:05:00'
  })
  expect(html).toBe(
    'It generated <span class="font-semibold">2 tasks</span>, <span class="font-semibold">1 agenda item</span> and <span class="font-semibold">0 comments.</span>'
  )
})
