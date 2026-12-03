import type {MeetingTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'

export interface ResponseProgressMeeting {
  meetingType: MeetingTypeEnum
  responseCount?: number | null
  respondentCount?: number | null
  team?: {readonly teamMembersCount?: number | null} | null
  meetingMembers?: ReadonlyArray<{readonly isSpectating?: boolean}>
}

export interface ResponseProgress {
  respondedCount: number
  expectedCount: number
  label: string
}

const isCount = (candidateCount: number | null | undefined): candidateCount is number =>
  typeof candidateCount === 'number' && Number.isInteger(candidateCount) && candidateCount >= 0

const getResponseCounts = (meeting: ResponseProgressMeeting, teamMembersCount: number) => {
  const {meetingType, responseCount, respondentCount, meetingMembers} = meeting
  if (meetingType === 'teamPrompt') {
    if (!isCount(responseCount)) return null
    return {respondedCount: responseCount, eligibleCount: teamMembersCount}
  }
  if (meetingType === 'teamHealth') {
    if (!isCount(respondentCount) || !meetingMembers) return null
    const spectatorCount = meetingMembers.filter((member) => member.isSpectating === true).length
    return {respondedCount: respondentCount, eligibleCount: teamMembersCount - spectatorCount}
  }
  return null
}

const getResponseProgress = (meeting: ResponseProgressMeeting): ResponseProgress | null => {
  const teamMembersCount = meeting.team?.teamMembersCount
  if (!isCount(teamMembersCount)) return null
  const responseCounts = getResponseCounts(meeting, teamMembersCount)
  if (!responseCounts) return null
  const {respondedCount, eligibleCount} = responseCounts
  const expectedCount = Math.max(eligibleCount, respondedCount)
  if (expectedCount === 0) return null
  return {respondedCount, expectedCount, label: `${respondedCount} of ${expectedCount} responded`}
}

export default getResponseProgress
