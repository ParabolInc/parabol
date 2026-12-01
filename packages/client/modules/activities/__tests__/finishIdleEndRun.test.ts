import finishIdleEndRun from '../finishIdleEndRun'
import type {IdleEndedResult} from '../idleEndRun'
import {idleEndedMeeting} from './idleMeetingFixtures'

const firstMeeting = idleEndedMeeting('first')
const secondMeeting = idleEndedMeeting('second')
const someEnded: IdleEndedResult = {endedMeetings: [firstMeeting], failedMeetings: [secondMeeting]}
const noneEnded: IdleEndedResult = {
  endedMeetings: [],
  failedMeetings: [firstMeeting, secondMeeting]
}
const makeOptions = (pathname: string) => ({
  pathname,
  goToActivities: jest.fn(async () => {}),
  showSnackbar: jest.fn()
})

test('lands on Activities with the result when the person is still on the review', async () => {
  const options = makeOptions('/meetings/idle')
  await finishIdleEndRun(someEnded, options)
  expect(options.goToActivities).toHaveBeenCalledWith(someEnded)
  expect(options.showSnackbar).not.toHaveBeenCalled()
})

test('tells a person who left how many ended, without moving them', async () => {
  const options = makeOptions('/me/tasks')
  await finishIdleEndRun(someEnded, options)
  expect(options.showSnackbar).toHaveBeenCalledWith('Ended 1 of 2 idle meetings.')
  expect(options.goToActivities).not.toHaveBeenCalled()
})

test('says plainly when none ended', async () => {
  const options = makeOptions('/meetings')
  await finishIdleEndRun(noneEnded, options)
  expect(options.showSnackbar).toHaveBeenCalledWith('Couldn’t end 2 idle meetings.')
})
