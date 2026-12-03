import reportClientError from '~/utils/reportClientError'
import endMeetingsInSequence, {
  END_MEETING_TIMEOUT_MS,
  type EndMeetingOutcome,
  getEndMeetingOutcome
} from '../endMeetingsInSequence'
import {flushPromises, makePendingEnd} from './pendingEnds'

jest.mock('~/utils/reportClientError', () => ({__esModule: true, default: jest.fn()}))

afterEach(() => {
  jest.useRealTimers()
  jest.clearAllMocks()
})

const ignoreStart = () => {}
const endAs = (outcomes: Record<string, EndMeetingOutcome>) => async (meetingId: string) =>
  outcomes[meetingId]!

test('ends meetings one at a time, in order, and says which one it is on', async () => {
  const pendingEnds = [makePendingEnd(), makePendingEnd()]
  const startedIds: string[] = []
  const onStart = jest.fn()
  const run = endMeetingsInSequence(
    ['a', 'b'],
    (meetingId) => {
      startedIds.push(meetingId)
      return pendingEnds[startedIds.length - 1]!.promise
    },
    onStart
  )
  await flushPromises()
  expect(startedIds).toEqual(['a'])
  pendingEnds[0]!.settle('ended')
  await flushPromises()
  expect(startedIds).toEqual(['a', 'b'])
  pendingEnds[1]!.settle('ended')
  expect(await run).toEqual({endedMeetings: ['a', 'b'], failedMeetings: []})
  expect(onStart.mock.calls).toEqual([[0], [1]])
})

test('counts a meeting someone else already ended as ended (D6)', async () => {
  const result = await endMeetingsInSequence(
    ['a', 'b'],
    endAs({a: 'alreadyEnded', b: 'ended'}),
    ignoreStart
  )
  expect(result).toEqual({endedMeetings: ['a', 'b'], failedMeetings: []})
})

test('keeps going after a failure and reports it', async () => {
  const result = await endMeetingsInSequence(
    ['a', 'b', 'c'],
    endAs({a: 'ended', b: 'failed', c: 'ended'}),
    ignoreStart
  )
  expect(result).toEqual({endedMeetings: ['a', 'c'], failedMeetings: ['b']})
})

test('counts an end that rejects as failed, and reports the error once', async () => {
  const socketError = new Error('socket closed')
  const endMeeting = async (meetingId: string): Promise<EndMeetingOutcome> => {
    if (meetingId === 'b') throw socketError
    return 'ended'
  }
  const result = await endMeetingsInSequence(['a', 'b'], endMeeting, ignoreStart)
  expect(result).toEqual({endedMeetings: ['a'], failedMeetings: ['b']})
  expect(reportClientError).toHaveBeenCalledTimes(1)
  expect(reportClientError).toHaveBeenCalledWith(socketError)
})

test('counts an end that throws before it returns a promise as failed, and reports it', async () => {
  const lookupError = new Error('no such meeting')
  const endMeeting = (meetingId: string) => {
    if (meetingId === 'b') throw lookupError
    return Promise.resolve<EndMeetingOutcome>('ended')
  }
  const result = await endMeetingsInSequence(['a', 'b', 'c'], endMeeting, ignoreStart)
  expect(result).toEqual({endedMeetings: ['a', 'c'], failedMeetings: ['b']})
  expect(reportClientError).toHaveBeenCalledTimes(1)
  expect(reportClientError).toHaveBeenCalledWith(lookupError)
})

test('counts an end that never answers as failed at exactly a minute, moves on, and does not report it', async () => {
  jest.useFakeTimers()
  const onStart = jest.fn()
  const endMeeting = (meetingId: string) =>
    meetingId === 'a'
      ? new Promise<EndMeetingOutcome>(() => {})
      : Promise.resolve<EndMeetingOutcome>('ended')
  const run = endMeetingsInSequence(['a', 'b'], endMeeting, onStart)
  await jest.advanceTimersByTimeAsync(END_MEETING_TIMEOUT_MS - 1)
  expect(onStart.mock.calls).toEqual([[0]])
  await jest.advanceTimersByTimeAsync(1)
  expect(await run).toEqual({endedMeetings: ['b'], failedMeetings: ['a']})
  expect(onStart.mock.calls).toEqual([[0], [1]])
  expect(reportClientError).not.toHaveBeenCalled()
  expect(jest.getTimerCount()).toBe(0)
})

test('counts an end that answers a moment before the minute as ended, and leaves no timer behind', async () => {
  jest.useFakeTimers()
  const endMeeting = () =>
    new Promise<EndMeetingOutcome>((resolve) => {
      setTimeout(() => resolve('ended'), END_MEETING_TIMEOUT_MS - 1)
    })
  const run = endMeetingsInSequence(['a'], endMeeting, ignoreStart)
  await jest.advanceTimersByTimeAsync(END_MEETING_TIMEOUT_MS - 1)
  expect(await run).toEqual({endedMeetings: ['a'], failedMeetings: []})
  expect(reportClientError).not.toHaveBeenCalled()
  expect(jest.getTimerCount()).toBe(0)
})

test('only an already-ended conflict counts as ended; any other error is a failure', () => {
  expect(getEndMeetingOutcome('CONFLICT')).toBe('alreadyEnded')
  expect(getEndMeetingOutcome('NOT_FOUND')).toBe('failed')
  expect(getEndMeetingOutcome(undefined)).toBe('failed')
})
