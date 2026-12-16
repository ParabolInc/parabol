import type {MeetingTypeEnum} from '../../../__generated__/MeetingCard_meeting.graphql'

export type ReplyAvailability = 'open' | 'notInMeeting' | 'meetingEnded' | 'gone'

export interface ReplyAvailabilityInput {
  meetingType: MeetingTypeEnum
  endedAt: string | null | undefined
  isViewerInMeeting: boolean
  isCommentActive: boolean
  isAnswerShared: boolean
}

const MEETING_TYPES_OPEN_AFTER_END: readonly MeetingTypeEnum[] = ['teamPrompt', 'teamHealth']

const getReplyAvailability = ({
  meetingType,
  endedAt,
  isViewerInMeeting,
  isCommentActive,
  isAnswerShared
}: ReplyAvailabilityInput): ReplyAvailability => {
  if (!isCommentActive || !isAnswerShared) return 'gone'
  if (endedAt && (!isViewerInMeeting || !MEETING_TYPES_OPEN_AFTER_END.includes(meetingType))) {
    return 'meetingEnded'
  }
  if (!isViewerInMeeting) return 'notInMeeting'
  return 'open'
}

export default getReplyAvailability
