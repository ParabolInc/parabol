import dayjs from 'dayjs'
import type {
  MeetingTypeEnum,
  NewMeetingPhaseTypeEnum
} from '../../../__generated__/MeetingCard_meeting.graphql'
import {phaseLabelLookup} from '../../../utils/meetings/lookups'
import plural from '../../../utils/plural'

interface MeetingStage {
  isAsync: boolean | null | undefined
  startAt: string | null | undefined
  endAt: string | null | undefined
  isComplete: boolean
  readyUserIds: readonly string[]
}

export interface StageTimeLimitSummaryInput {
  meetingType: MeetingTypeEnum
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
  const {meetingType, phases, notificationCreatedAt, reflectionCount, facilitatorUserId} = input
  const {meetingMemberUserIds, isMeetingEnded} = input
  const runningTimedStages = phases.flatMap(({phaseType, stages}, phaseIndex) =>
    stages.flatMap(({isAsync, startAt, endAt, isComplete, readyUserIds}, stageIndex) => {
      const isStartedTimedStage =
        !!isAsync && !!startAt && !dayjs(startAt).isAfter(notificationCreatedAt)
      const isFinishedBeforeNotification = !!endAt && dayjs(endAt).isBefore(notificationCreatedAt)
      return isStartedTimedStage && !isFinishedBeforeNotification
        ? [
            {
              phaseType,
              phaseIndex,
              isLastStageInPhase: stageIndex === stages.length - 1,
              startAt,
              isComplete,
              readyUserIds
            }
          ]
        : []
    })
  )
  const endedStage = runningTimedStages
    .sort((stageA, stageB) => dayjs(stageA.startAt).diff(stageB.startAt))
    .at(-1)
  if (!endedStage) return {details: '', nextPhaseLabel: null}
  const teammateUserIds = meetingMemberUserIds.filter((userId) => userId !== facilitatorUserId)
  const readyTeammateCount = teammateUserIds.filter((userId) =>
    endedStage.readyUserIds.includes(userId)
  ).length
  const hasReadyCount = meetingType !== 'poker' && teammateUserIds.length > 0
  const endedAtTime = dayjs(notificationCreatedAt).format('h:mm A')
  const detailParts = [
    `${phaseLabelLookup[endedStage.phaseType]} ended at ${endedAtTime}`,
    reflectionCount !== null && `${reflectionCount} ${plural(reflectionCount, 'reflection')}`,
    hasReadyCount &&
      `${readyTeammateCount} of ${teammateUserIds.length} ${plural(teammateUserIds.length, 'teammate')} marked ready`
  ]
  const nextPhase = endedStage.isLastStageInPhase ? phases[endedStage.phaseIndex + 1] : undefined
  const isStageOpen = !endedStage.isComplete && !isMeetingEnded
  return {
    details: detailParts.filter(Boolean).join(' · '),
    nextPhaseLabel: isStageOpen && nextPhase ? phaseLabelLookup[nextPhase.phaseType] : null
  }
}

export default getStageTimeLimitSummary
