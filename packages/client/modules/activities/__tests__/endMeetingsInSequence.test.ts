import endMeetingsInSequence, {
  END_MEETING_TIMEOUT_MS,
  type EndMeetingOutcome,
  getEndMeetingOutcome
} from '../endMeetingsInSequence'
import {flushPromises, makePendingEnd} from './pendingEnds'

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

test('counts an end that throws as failed', async () => {
  const endMeeting = async (meetingId: string): Promise<EndMeetingOutcome> => {
    if (meetingId === 'b') throw new Error('socket closed')
    return 'ended'
  }
  const result = await endMeetingsInSequence(['a', 'b'], endMeeting, ignoreStart)
  expect(result).toEqual({endedMeetings: ['a'], failedMeetings: ['b']})
})

test('counts an end that never answers as failed after a minute, and moves on', async () => {
  jest.useFakeTimers()
  const endMeeting = (meetingId: string) =>
    meetingId === 'a'
      ? new Promise<EndMeetingOutcome>(() => {})
      : Promise.resolve<EndMeetingOutcome>('ended')
  const run = endMeetingsInSequence(['a', 'b'], endMeeting, ignoreStart)
  await jest.advanceTimersByTimeAsync(END_MEETING_TIMEOUT_MS)
  expect(await run).toEqual({endedMeetings: ['b'], failedMeetings: ['a']})
  jest.useRealTimers()
})

test('only an already-ended conflict counts as ended; any other error is a failure', () => {
  expect(getEndMeetingOutcome('CONFLICT')).toBe('alreadyEnded')
  expect(getEndMeetingOutcome('NOT_FOUND')).toBe('failed')
  expect(getEndMeetingOutcome(undefined)).toBe('failed')
})
