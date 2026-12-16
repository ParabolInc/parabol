import type {MeetingTypeEnum} from '../../../__generated__/SummarySheet_meeting.graphql'
import {MeetingTypeToReadable} from '../../../utils/meetings/lookups'
import plural from '../../../utils/plural'
import getHistoryRowTime from './getHistoryRowTime'

interface PastMeetingSublineMeeting {
  meetingType: MeetingTypeEnum
  endedAt: string | null
  memberCount: number
}

const getPastMeetingSubline = (
  {meetingType, endedAt, memberCount}: PastMeetingSublineMeeting,
  eventCreatedAt: string,
  now: number
) => {
  const endedDate = getHistoryRowTime(endedAt ?? eventCreatedAt, now, {isAlwaysAbsolute: true})
  const members = `${memberCount} ${plural(memberCount, 'member')}`
  return `${MeetingTypeToReadable[meetingType]} · Ended ${endedDate} · ${members}`
}

export default getPastMeetingSubline
