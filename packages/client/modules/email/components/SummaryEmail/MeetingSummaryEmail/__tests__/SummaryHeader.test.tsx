import type {SummaryHeader_meeting$key} from 'parabol-client/__generated__/SummaryHeader_meeting.graphql'
import {renderToStaticMarkup} from 'react-dom/server'
import SummaryHeader from '../SummaryHeader'

let mockMeeting: object

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockMeeting
}))

const meeting = {
  createdAt: '2026-12-01T10:00:00.000Z',
  name: 'Sprint 12 Retro',
  team: {name: 'C Team'},
  autoEndsAt: null,
  endedAt: '2026-12-10T09:05:00.000Z'
}

const renderHeader = (overrides: object = {}) => {
  mockMeeting = {...meeting, ...overrides}
  return renderToStaticMarkup(
    <SummaryHeader
      meeting={{} as unknown as SummaryHeader_meeting$key}
      corsOptions={{}}
      teamDashUrl='https://example.test/team/t1'
      meetingUrl='https://example.test/meet/m1'
    />
  )
}

test('a meeting Parabol ended gives the reason', () => {
  const html = renderHeader({autoEndsAt: '2026-12-10T09:00:00.000Z'})
  expect(html).toContain('Ended by Parabol because it had gone idle')
})

test.each([
  ['it never had an end date', null],
  ['a person ended it before its date', '2026-12-11T09:00:00.000Z']
])('a meeting with no Parabol end says nothing about who ended it: %s', (_label, autoEndsAt) => {
  const html = renderHeader({autoEndsAt})
  expect(html).not.toContain('Ended by')
})

const countRows = (html: string) => html.match(/<tr>/g)!.length

test('the reason takes one row of its own, and a meeting with no Parabol end gains none', () => {
  const handEnded = renderHeader({autoEndsAt: null})
  const autoEnded = renderHeader({autoEndsAt: '2026-12-10T09:00:00.000Z'})
  expect(countRows(autoEnded) - countRows(handEnded)).toBe(1)
})
