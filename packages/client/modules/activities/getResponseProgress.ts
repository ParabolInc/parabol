import type {MeetingTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'

export interface ResponseProgressMeeting {
  meetingType: MeetingTypeEnum
  responseCount?: number
  respondentCount?: number
  team?: {readonly teamMembersCount?: number} | null
  meetingMembers?: ReadonlyArray<{readonly isSpectating?: boolean}>
}

export interface ResponseProgress {
  respondedCount: number
  expectedCount: number
  label: string
}

const getTotalAndResponded = (meeting: ResponseProgressMeeting, teamMembersCount: number) => {
  const {meetingType, responseCount, respondentCount, meetingMembers} = meeting
  if (meetingType === 'teamPrompt') {
    if (responseCount === undefined) return null
    return {respondedCount: responseCount, total: teamMembersCount}
  }
  if (meetingType === 'teamHealth') {
    if (respondentCount === undefined || !meetingMembers) return null
    const spectatorCount = meetingMembers.filter((member) => member.isSpectating === true).length
    return {respondedCount: respondentCount, total: teamMembersCount - spectatorCount}
  }
  return null
}

const getResponseProgress = (meeting: ResponseProgressMeeting): ResponseProgress | null => {
  const teamMembersCount = meeting.team?.teamMembersCount
  if (typeof teamMembersCount !== 'number') return null
  const counts = getTotalAndResponded(meeting, teamMembersCount)
  if (!counts) return null
  const {respondedCount, total} = counts
  const expectedCount = Math.max(total, respondedCount)
  return {respondedCount, expectedCount, label: `${respondedCount} of ${expectedCount} responded`}
}

export default getResponseProgress
