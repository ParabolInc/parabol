import getIdleEndedBannerCopy from '../getIdleEndedBannerCopy'
import {idleRunMeeting} from './idleMeetingFixtures'

const runMeetingsOf = (...meetingIds: string[]) => meetingIds.map(idleRunMeeting)

test('says how many ended and where their summaries are (answer 1)', () => {
  expect(
    getIdleEndedBannerCopy({endedMeetings: runMeetingsOf('a', 'b'), failedMeetings: []})
  ).toEqual({
    title: 'Ended 2 meetings',
    body: 'Their summaries are in History.'
  })
  expect(getIdleEndedBannerCopy({endedMeetings: runMeetingsOf('a'), failedMeetings: []})).toEqual({
    title: 'Ended 1 meeting',
    body: 'Its summary is in History.'
  })
})

test('names the one meeting that could not end, as the board does', () => {
  expect(
    getIdleEndedBannerCopy({
      endedMeetings: runMeetingsOf('a', 'b'),
      failedMeetings: runMeetingsOf('9')
    })
  ).toEqual({
    title: 'Ended 2 of 3 meetings',
    body: 'Retro 9 could not be ended. It is still picked in the review, so you can try again. The other summaries are in History.'
  })
})

test('counts the meetings that could not end when there are several', () => {
  expect(
    getIdleEndedBannerCopy({
      endedMeetings: runMeetingsOf('a'),
      failedMeetings: runMeetingsOf('b', 'c')
    })
  ).toEqual({
    title: 'Ended 1 of 3 meetings',
    body: '2 meetings could not be ended. They are still picked in the review, so you can try again. The other summary is in History.'
  })
})

test('says plainly when none ended', () => {
  expect(getIdleEndedBannerCopy({endedMeetings: [], failedMeetings: runMeetingsOf('a')})).toEqual({
    title: 'Couldn’t end 1 meeting',
    body: 'Retro a is still picked in the review, so you can try again.'
  })
  expect(
    getIdleEndedBannerCopy({endedMeetings: [], failedMeetings: runMeetingsOf('a', 'b', 'c')})
  ).toEqual({
    title: 'Couldn’t end 3 meetings',
    body: 'They are still picked in the review, so you can try again.'
  })
})
