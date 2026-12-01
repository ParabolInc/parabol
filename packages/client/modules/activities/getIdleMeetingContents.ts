import type {
  MeetingTypeEnum,
  NewMeetingPhaseTypeEnum
} from '~/__generated__/MeetingCard_meeting.graphql'
import getMeetingPhase from '~/utils/getMeetingPhase'
import getEndMeetingEffects, {type EndMeetingEffects} from '~/utils/meetings/getEndMeetingEffects'
import plural from '~/utils/plural'
import getResponseProgress from './getResponseProgress'

export interface IdleContentsMeeting {
  meetingType: MeetingTypeEnum
  facilitatorStageId: string
  phases: ReadonlyArray<{
    readonly phaseType: NewMeetingPhaseTypeEnum
    readonly stages: ReadonlyArray<{
      readonly id: string
      readonly isComplete: boolean
      readonly taskId?: string
      readonly finalScore?: string | null
    }>
  }>
  reflectionGroups?: ReadonlyArray<{readonly reflections: ReadonlyArray<{readonly id: string}>}>
  responseCount?: number | null
  respondentCount?: number | null
  meetingMembers?: ReadonlyArray<{readonly isSpectating?: boolean}>
  team?: {
    readonly teamMembersCount?: number | null
    readonly agendaItems?: ReadonlyArray<{readonly id: string}>
  } | null
}

export interface IdleMeetingContentsSummary {
  count: string | null
  label: string
  isEmpty: boolean
  note: string | null
}

type IdleContentsStage = IdleContentsMeeting['phases'][number]['stages'][number]

const toContents = (
  count: string | null,
  label: string,
  note: string | null
): IdleMeetingContentsSummary => ({count, label, isEmpty: false, note})

const toEmptyContents = (note: string | null): IdleMeetingContentsSummary => ({
  count: null,
  label: 'Nothing added',
  isEmpty: true,
  note
})

const toCountedContents = (count: number, noun: string, note: string | null) =>
  count === 0 ? toEmptyContents(note) : toContents(`${count}`, plural(count, noun), note)

const getEndNote = (meeting: IdleContentsMeeting): string | null => {
  const endMeetingEffects: EndMeetingEffects | undefined = getEndMeetingEffects(meeting)
  if (endMeetingEffects?.clearsAgenda) return 'Ending it clears the agenda and archives done tasks'
  if (endMeetingEffects?.archivesDoneTasks) return 'Ending it archives the team’s done tasks'
  return null
}

const getRetroContents = (meeting: IdleContentsMeeting, note: string | null) => {
  const {phases, facilitatorStageId, reflectionGroups = []} = meeting
  const stoppedPhase = getMeetingPhase(phases, facilitatorStageId)
  switch (stoppedPhase?.phaseType) {
    case 'discuss': {
      const topicCount = stoppedPhase.stages.length
      if (topicCount === 0) return toEmptyContents(note)
      const discussedCount = stoppedPhase.stages.filter((stage) => stage.isComplete).length
      if (discussedCount === 0) {
        return toContents(
          null,
          `${topicCount} ${plural(topicCount, 'topic')}, none discussed`,
          note
        )
      }
      return toContents(`${discussedCount} of ${topicCount}`, 'topics discussed', note)
    }
    case 'group':
    case 'vote': {
      const groupCount = reflectionGroups.filter((group) => group.reflections.length > 0).length
      return toCountedContents(groupCount, 'group', note)
    }
    default: {
      const reflectionCount = reflectionGroups.reduce(
        (reflectionTotal, group) => reflectionTotal + group.reflections.length,
        0
      )
      return toCountedContents(reflectionCount, 'reflection', note)
    }
  }
}

const getPokerContents = (meeting: IdleContentsMeeting, note: string | null) => {
  const estimatePhase = meeting.phases.find((phase) => phase.phaseType === 'ESTIMATE')
  const stagesByTaskId = new Map<string, IdleContentsStage[]>()
  estimatePhase?.stages.forEach((stage) => {
    if (!stage.taskId) return
    const taskStages = stagesByTaskId.get(stage.taskId) ?? []
    taskStages.push(stage)
    stagesByTaskId.set(stage.taskId, taskStages)
  })
  const storyCount = stagesByTaskId.size
  if (storyCount === 0) return toEmptyContents(note)
  const estimatedCount = [...stagesByTaskId.values()].filter((taskStages) =>
    taskStages.every((stage) => !!stage.finalScore)
  ).length
  if (estimatedCount === 0) {
    const storyLabel = plural(storyCount, 'story', 'stories')
    return toContents(null, `${storyCount} ${storyLabel}, none estimated`, note)
  }
  return toContents(`${estimatedCount} of ${storyCount}`, 'stories estimated', note)
}

const getResponseContents = (meeting: IdleContentsMeeting, note: string | null) => {
  const responseProgress = getResponseProgress(meeting)
  if (!responseProgress || responseProgress.respondedCount === 0) return toEmptyContents(note)
  const {respondedCount, expectedCount} = responseProgress
  return toContents(`${respondedCount} of ${expectedCount}`, 'responded', note)
}

const getIdleMeetingContents = (meeting: IdleContentsMeeting): IdleMeetingContentsSummary => {
  const note = getEndNote(meeting)
  switch (meeting.meetingType) {
    case 'retrospective':
      return getRetroContents(meeting, note)
    case 'poker':
      return getPokerContents(meeting, note)
    case 'action':
      return toCountedContents(meeting.team?.agendaItems?.length ?? 0, 'agenda item', note)
    case 'teamPrompt':
    case 'teamHealth':
      return getResponseContents(meeting, note)
    default:
      return toEmptyContents(note)
  }
}

export default getIdleMeetingContents
