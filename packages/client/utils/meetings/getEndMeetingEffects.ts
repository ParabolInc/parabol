import type {
  MeetingTypeEnum,
  NewMeetingPhaseTypeEnum
} from '~/__generated__/MeetingCard_meeting.graphql'
import getMeetingPhase from '../getMeetingPhase'

export interface EndMeetingStage {
  id: string
  isComplete: boolean
}

export interface EndMeetingPhase {
  phaseType: NewMeetingPhaseTypeEnum
  stages: readonly EndMeetingStage[]
}

export interface EndingMeeting {
  meetingType: MeetingTypeEnum
  phases: readonly EndMeetingPhase[]
  facilitatorStageId: string
}

export interface EndMeetingEffects {
  isKill: boolean
  archivesDoneTasks: boolean
  clearsAgenda: boolean
}

const getEndMeetingEffects = (meeting: EndingMeeting): EndMeetingEffects => {
  const {meetingType, phases, facilitatorStageId} = meeting
  const phasesAtEnd = phases.map(({phaseType, stages}) => ({
    phaseType,
    stages: stages.map((stage) =>
      stage.id === facilitatorStageId ? {...stage, isComplete: true} : stage
    )
  }))
  const phaseAtEnd = getMeetingPhase(phasesAtEnd)
  switch (meetingType) {
    case 'action': {
      const resetsTeam =
        !phaseAtEnd || phaseAtEnd.phaseType === 'agendaitems' || phaseAtEnd.phaseType === 'lastcall'
      return {isKill: !resetsTeam, archivesDoneTasks: resetsTeam, clearsAgenda: resetsTeam}
    }
    case 'retrospective': {
      const reachedDiscuss = !phaseAtEnd || phaseAtEnd.phaseType === 'discuss'
      return {
        isKill: !reachedDiscuss,
        archivesDoneTasks: reachedDiscuss && phases.some(({phaseType}) => phaseType === 'updates'),
        clearsAgenda: false
      }
    }
    case 'poker':
      return {
        isKill: !!phaseAtEnd && phaseAtEnd.phaseType !== 'ESTIMATE',
        archivesDoneTasks: false,
        clearsAgenda: false
      }
    case 'teamPrompt':
    case 'teamHealth':
      return {isKill: false, archivesDoneTasks: false, clearsAgenda: false}
  }
}

export default getEndMeetingEffects
