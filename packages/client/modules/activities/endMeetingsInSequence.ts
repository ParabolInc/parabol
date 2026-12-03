import type {GraphQLErrorCode} from '~/utils/relay/GraphQLServerError'
import reportClientError from '~/utils/reportClientError'

export type EndMeetingOutcome = 'ended' | 'alreadyEnded' | 'failed'

export const END_MEETING_TIMEOUT_MS = 60_000

export interface EndMeetingsResult<TMeeting> {
  endedMeetings: TMeeting[]
  failedMeetings: TMeeting[]
}

export const getEndMeetingOutcome = (code: GraphQLErrorCode | undefined) =>
  code === 'CONFLICT' ? 'alreadyEnded' : 'failed'

const settleEnd = async <TMeeting>(
  meeting: TMeeting,
  endMeeting: (meeting: TMeeting) => Promise<EndMeetingOutcome>
): Promise<EndMeetingOutcome> => {
  try {
    return await endMeeting(meeting)
  } catch (error) {
    reportClientError(error)
    return 'failed'
  }
}

const endWithinTimeout = async <TMeeting>(
  meeting: TMeeting,
  endMeeting: (meeting: TMeeting) => Promise<EndMeetingOutcome>
) => {
  let timeoutTimer: ReturnType<typeof setTimeout> | undefined
  const timeoutOutcome = new Promise<EndMeetingOutcome>((resolve) => {
    timeoutTimer = setTimeout(() => resolve('failed'), END_MEETING_TIMEOUT_MS)
  })
  try {
    return await Promise.race([settleEnd(meeting, endMeeting), timeoutOutcome])
  } finally {
    clearTimeout(timeoutTimer)
  }
}

const endMeetingsInSequence = async <TMeeting>(
  meetings: readonly TMeeting[],
  endMeeting: (meeting: TMeeting) => Promise<EndMeetingOutcome>,
  onStart: (index: number) => void
): Promise<EndMeetingsResult<TMeeting>> => {
  const endedMeetings: TMeeting[] = []
  const failedMeetings: TMeeting[] = []
  for (const [index, meeting] of meetings.entries()) {
    onStart(index)
    const outcome = await endWithinTimeout(meeting, endMeeting)
    if (outcome === 'failed') {
      failedMeetings.push(meeting)
    } else {
      endedMeetings.push(meeting)
    }
  }
  return {endedMeetings, failedMeetings}
}

export default endMeetingsInSequence
