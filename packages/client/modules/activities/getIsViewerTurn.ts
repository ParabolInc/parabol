import type {MeetingTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'

export interface ViewerTurnMeeting {
  meetingType: MeetingTypeEnum
  endedAt?: string | null
  responses?: ReadonlyArray<{readonly userId: string; readonly sharedAt?: string | null}>
  isViewerComplete?: boolean
  viewerMeetingMember?: {readonly isSpectating?: boolean} | null
}

const getIsViewerTurn = (meeting: ViewerTurnMeeting, viewerId: string) => {
  const {meetingType, endedAt, responses, isViewerComplete, viewerMeetingMember} = meeting
  if (endedAt !== null) return false
  if (meetingType === 'teamPrompt') {
    if (!Array.isArray(responses)) return false
    return !responses.some((response) => response.userId === viewerId && response.sharedAt)
  }
  if (meetingType === 'teamHealth') {
    if (isViewerComplete !== false) return false
    return viewerMeetingMember === null || viewerMeetingMember?.isSpectating === false
  }
  return false
}

export default getIsViewerTurn
