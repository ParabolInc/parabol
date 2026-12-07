import reportClientError from '~/utils/reportClientError'
import {getIdleEndRun, startIdleEndRun, subscribeToIdleEndRun} from '../idleEndRun'
import {idleRunMeeting} from './idleMeetingFixtures'
import {flushPromises, makePendingEnd} from './pendingEnds'

jest.mock('~/utils/reportClientError', () => ({__esModule: true, default: jest.fn()}))

const firstMeeting = idleRunMeeting('first')
const secondMeeting = idleRunMeeting('second')

test('tells subscribers which meeting it is on, then hands over the result and clears', async () => {
  const pendingEnds = [makePendingEnd(), makePendingEnd()]
  let endCount = 0
  const endMeeting = () => pendingEnds[endCount++]!.promise
  const progressIndexes: (number | null)[] = []
  const unsubscribe = subscribeToIdleEndRun(() =>
    progressIndexes.push(getIdleEndRun()?.index ?? null)
  )
  const finishRun = jest.fn()

  expect(startIdleEndRun([firstMeeting, secondMeeting], endMeeting, finishRun)).toBe(true)
  expect(getIdleEndRun()).toEqual({meetings: [firstMeeting, secondMeeting], index: 0})
  pendingEnds[0]!.settle('ended')
  await flushPromises()
  expect(getIdleEndRun()?.index).toBe(1)
  pendingEnds[1]!.settle('failed')
  await flushPromises()

  expect(finishRun).toHaveBeenCalledWith({
    endedMeetings: [firstMeeting],
    failedMeetings: [secondMeeting]
  })
  expect(getIdleEndRun()).toBeNull()
  expect(progressIndexes).toEqual([0, 1, null])
  unsubscribe()
})

test('refuses a second run while one is in flight', async () => {
  const pendingEnd = makePendingEnd()
  const secondEndMeeting = jest.fn(async () => 'ended' as const)
  expect(
    startIdleEndRun(
      [firstMeeting],
      () => pendingEnd.promise,
      () => {}
    )
  ).toBe(true)
  expect(startIdleEndRun([secondMeeting], secondEndMeeting, () => {})).toBe(false)
  pendingEnd.settle('ended')
  await flushPromises()
  expect(secondEndMeeting).not.toHaveBeenCalled()
  expect(getIdleEndRun()).toBeNull()
  expect(startIdleEndRun([secondMeeting], secondEndMeeting, () => {})).toBe(true)
  await flushPromises()
  expect(secondEndMeeting).toHaveBeenCalledTimes(1)
})

test('keeps the run set, and refuses another, until its finish step settles', async () => {
  let settleFinishStep: () => void = () => {}
  const finishStep = new Promise<void>((resolve) => {
    settleFinishStep = resolve
  })
  const finishRun = jest.fn(() => finishStep)
  startIdleEndRun([firstMeeting, secondMeeting], async () => 'ended', finishRun)
  await flushPromises()
  expect(finishRun).toHaveBeenCalledTimes(1)
  expect(getIdleEndRun()).toEqual({meetings: [firstMeeting, secondMeeting], index: 1})
  expect(
    startIdleEndRun(
      [firstMeeting],
      async () => 'ended',
      () => {}
    )
  ).toBe(false)
  settleFinishStep()
  await flushPromises()
  expect(getIdleEndRun()).toBeNull()
})

test('hands back the same run object on every read until it publishes a new one', async () => {
  const pendingEnd = makePendingEnd()
  startIdleEndRun(
    [firstMeeting],
    () => pendingEnd.promise,
    () => {}
  )
  expect(getIdleEndRun()).not.toBeNull()
  expect(getIdleEndRun()).toBe(getIdleEndRun())
  pendingEnd.settle('ended')
  await flushPromises()
  expect(getIdleEndRun()).toBeNull()
})

test('starts nothing with no meetings', () => {
  expect(
    startIdleEndRun(
      [],
      async () => 'ended',
      () => {}
    )
  ).toBe(false)
  expect(getIdleEndRun()).toBeNull()
})

test('clears the run and reports the error when its finish step fails', async () => {
  const navigationError = new Error('navigation failed')
  startIdleEndRun(
    [firstMeeting],
    async () => 'ended',
    async () => {
      throw navigationError
    }
  )
  await flushPromises()
  expect(getIdleEndRun()).toBeNull()
  expect(reportClientError).toHaveBeenCalledWith(navigationError)
})
