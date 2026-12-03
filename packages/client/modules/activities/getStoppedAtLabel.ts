import type {NewMeetingPhaseTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'
import getMeetingPhase from '~/utils/getMeetingPhase'
import {phaseLabelLookup} from '~/utils/meetings/lookups'

export interface StoppedAtMeeting {
  phases: ReadonlyArray<{
    readonly phaseType: NewMeetingPhaseTypeEnum
    readonly stages: ReadonlyArray<{readonly id: string; readonly isComplete: boolean}>
  }>
  facilitatorStageId: string
}

const getStoppedAtLabel = (meeting: StoppedAtMeeting): string | null => {
  const phaseType = getMeetingPhase(meeting.phases, meeting.facilitatorStageId)?.phaseType
  if (!phaseType) return null
  return phaseType === 'RESPONSES' ? 'Responses' : (phaseLabelLookup[phaseType] ?? null)
}

export default getStoppedAtLabel
