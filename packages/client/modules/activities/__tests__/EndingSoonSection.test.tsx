import {renderToStaticMarkup} from 'react-dom/server'
import EndingSoonSection from '../EndingSoonSection'
import type {NowMeeting} from '../getNowCards'

jest.mock('../../../components/MeetingCard', () => ({
  __esModule: true,
  default: ({meeting, showViewerTurn}: {meeting: {id: string}; showViewerTurn?: boolean}) =>
    jest.requireActual('react').createElement('div', {
      'data-meeting-id': meeting.id,
      'data-show-viewer-turn': String(!!showViewerTurn)
    })
}))

const meetings = [{id: 'soonest'}, {id: 'later'}] as unknown as NowMeeting[]

test('names the section Ending soon and says what ends it and what keeps a meeting open', () => {
  const markup = renderToStaticMarkup(<EndingSoonSection endingSoonMeetings={meetings} />)
  expect(markup).toMatch(/<h2[^>]*>Ending soon<\/h2>/)
  expect(markup).toContain(
    'Parabol ends each of these unless someone does something in it. Opening one isn’t enough.'
  )
})

test('promises no date, since a card whose date has passed shows none', () => {
  const markup = renderToStaticMarkup(<EndingSoonSection endingSoonMeetings={meetings} />)
  expect(markup).not.toMatch(/date shown|on the date/)
})

test('draws a card for each meeting, in the order given, with the same card Now uses', () => {
  const markup = renderToStaticMarkup(<EndingSoonSection endingSoonMeetings={meetings} />)
  const ids = [...markup.matchAll(/data-meeting-id="([^"]+)"/g)].map(([, id]) => id)
  expect(ids).toEqual(['soonest', 'later'])
  expect(markup).toContain('data-show-viewer-turn="true"')
})

test('names no number of days, which would be false for a meeting that was idle for a year', () => {
  const markup = renderToStaticMarkup(<EndingSoonSection endingSoonMeetings={meetings} />)
  expect(markup).not.toMatch(/\d+ days|60|90|month|year/)
})

test('offers nothing to dismiss or hide the section', () => {
  const markup = renderToStaticMarkup(<EndingSoonSection endingSoonMeetings={meetings} />)
  expect(markup).not.toMatch(/<button|aria-label="(Dismiss|Hide|Close)"/)
})
