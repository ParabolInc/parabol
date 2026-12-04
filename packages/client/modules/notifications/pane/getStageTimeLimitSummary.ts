import dayjs from 'dayjs'
import type {NewMeetingPhaseTypeEnum} from '../../../__generated__/MeetingCard_meeting.graphql'
import {phaseLabelLookup} from '../../../utils/meetings/lookups'
import plural from '../../../utils/plural'

interface MeetingStage {
  isAsync: boolean | null | undefined
  startAt: string | null | undefined
  isComplete: boolean
  readyUserIds: readonly string[]
}

export interface StageTimeLimitSummaryInput {
  phases: readonly {phaseType: NewMeetingPhaseTypeEnum; stages: readonly MeetingStage[]}[]
  notificationCreatedAt: string
  reflectionCount: number | null
  facilitatorUserId: string | null
  meetingMemberUserIds: readonly string[]
  isMeetingEnded: boolean
}

export interface StageTimeLimitSummary {
  details: string
  nextPhaseLabel: string | null
}

const getStageTimeLimitSummary = (input: StageTimeLimitSummaryInput): StageTimeLimitSummary => {
  const {phases, notificationCreatedAt, reflectionCount, facilitatorUserId} = input
  const {meetingMemberUserIds, isMeetingEnded} = input
  const startedTimedStages = phases.flatMap(({phaseType, stages}, phaseIndex) =>
    stages.flatMap(({isAsync, startAt, isComplete, readyUserIds}) =>
      isAsync && startAt && !dayjs(startAt).isAfter(notificationCreatedAt)
        ? [{phaseType, phaseIndex, startAt, isComplete, readyUserIds}]
        : []
    )
  )
  const endedStage = startedTimedStages
    .sort((stageA, stageB) => dayjs(stageA.startAt).diff(stageB.startAt))
    .at(-1)
  if (!endedStage) return {details: '', nextPhaseLabel: null}
  const teammateUserIds = meetingMemberUserIds.filter((userId) => userId !== facilitatorUserId)
  const readyTeammateCount = teammateUserIds.filter((userId) =>
    endedStage.readyUserIds.includes(userId)
  ).length
  const endedAtTime = dayjs(notificationCreatedAt).format('h:mm A')
  const detailParts = [
    `${phaseLabelLookup[endedStage.phaseType]} ended at ${endedAtTime}`,
    reflectionCount !== null && `${reflectionCount} ${plural(reflectionCount, 'reflection')}`,
    teammateUserIds.length > 0 &&
      `${readyTeammateCount} of ${teammateUserIds.length} ${plural(teammateUserIds.length, 'teammate')} marked ready`
  ]
  const nextPhase = phases[endedStage.phaseIndex + 1]
  const isStageOpen = !endedStage.isComplete && !isMeetingEnded
  return {
    details: detailParts.filter(Boolean).join(' · '),
    nextPhaseLabel: isStageOpen && nextPhase ? phaseLabelLookup[nextPhase.phaseType] : null
  }
}

export default getStageTimeLimitSummary
