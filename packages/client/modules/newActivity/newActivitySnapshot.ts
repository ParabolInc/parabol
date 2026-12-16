import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {DemoPhaseKey} from './demoPhases'

export interface DemoPlaybackSnapshot {
  restartKey: string
  showKey: string | undefined
  phaseKey: DemoPhaseKey | undefined
  step: number
  isPlaying: boolean
}

// what New Activity had picked when it opened the calendar, for a click on an empty hour to start
export interface CalendarPicks {
  type: MeetingTypeEnum
  templateId: string | null
  teamId: string | null
}

// What New Activity showed when it opened the calendar, kept in its own history entry, so going
// back to it shows the same meeting, template, team and demo step
export interface NewActivitySnapshot {
  type: MeetingTypeEnum
  picks: Partial<Record<MeetingTypeEnum, string>>
  teamId: string | null | undefined
  playback: DemoPlaybackSnapshot | null
}
