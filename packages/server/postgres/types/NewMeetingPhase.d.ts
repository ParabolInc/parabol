import type {IcebreakerCardKind} from '../../utils/icebreakerDeck'

export interface GenericMeetingStage {
  id: string
  isAsync?: boolean | null
  isComplete: boolean
  isNavigable: boolean
  isNavigableByFacilitator: boolean
  startAt?: Date
  endAt?: Date
  scheduledEndTime?: Date | null
  suggestedEndTime?: Date
  suggestedTimeLimit?: number
  viewCount: number
  readyToAdvance?: string[]
  phaseType: string
}

export interface AgendaItemStage extends GenericMeetingStage {
  phaseType: 'agendaitems'
  agendaItemId: string
  discussionId: string
}

export interface CheckInStage extends GenericMeetingStage {
  phaseType: 'checkin'
  teamMemberId: string
  sortOrder?: string
  durations?: number[]
}

export interface DiscussStage extends GenericMeetingStage {
  phaseType: 'discuss'
  reflectionGroupId: string
  discussionId: string
  sortOrder: number
}

export interface EstimateStage extends GenericMeetingStage {
  phaseType: 'ESTIMATE'
  creatorUserId: string
  serviceTaskId: string
  taskId: string
  sortOrder: number
  dimensionRefIdx: number
  scores: {
    userId: string
    label: string
  }[]
  isVoting: boolean
  discussionId: string
}

export interface ReflectStage extends GenericMeetingStage {
  phaseType: 'reflect'
}

// a retro's Team Health stage. Older retros ran a one-question pulse here, with labels to vote on.
// Without labels, the stage shows the retro's Team Health check instead
export interface TeamHealthStage extends GenericMeetingStage {
  phaseType: 'TEAM_HEALTH'
  votes: {
    userId: string
    vote: number
  }[]
  isRevealed: boolean
  question: string
  labels: string[]
  durations?: number[]
}

export interface TeamPromptResponseStage extends GenericMeetingStage {
  phaseType: 'RESPONSES'
  teamMemberId: string
  sortOrder?: string
  discussionId: string
}

export interface UpdatesStage extends GenericMeetingStage {
  phaseType: 'updates'
  teamMemberId: string
  sortOrder?: string
  durations?: number[]
}

export interface FirstCallStage extends GenericMeetingStage {
  phaseType: 'firstcall'
}

export interface LastCallStage extends GenericMeetingStage {
  phaseType: 'lastcall'
}

export interface GroupStage extends GenericMeetingStage {
  phaseType: 'group'
}

export interface VoteStage extends GenericMeetingStage {
  phaseType: 'vote'
}

export interface ScopeStage extends GenericMeetingStage {
  phaseType: 'SCOPE'
}

export interface GenericMeetingPhase {
  id: string
}

export interface FirstCallPhase extends GenericMeetingPhase {
  phaseType: 'firstcall'
  stages: [FirstCallStage]
}

export interface LastCallPhase extends GenericMeetingPhase {
  phaseType: 'lastcall'
  stages: [LastCallStage]
}

export interface GroupPhase extends GenericMeetingPhase {
  phaseType: 'group'
  stages: [GroupStage]
}

export interface VotePhase extends GenericMeetingPhase {
  phaseType: 'vote'
  stages: [VoteStage]
}

export interface ScopePhase extends GenericMeetingPhase {
  phaseType: 'SCOPE'
  stages: [ScopeStage]
}

export interface AgendaItemPhase extends GenericMeetingPhase {
  phaseType: 'agendaitems'
  stages: AgendaItemStage[]
}

export interface CheckInPhase extends GenericMeetingPhase {
  phaseType: 'checkin'
  stages: [CheckInStage, ...CheckInStage[]]
  checkInGreeting: {content: string; language: string}
  checkInQuestion: string
  /** The deck card checkInQuestion holds, null when the facilitator typed it */
  icebreakerCardId?: string | null
  /** Cards swapped away in this meeting, so a swap never deals them again */
  skippedIcebreakerCardIds?: string[]
  /** The round of answers the current question collects. The first round is the phase id */
  icebreakerRoundId?: string
  /** The current question came from Generate new question rather than the deck or the facilitator */
  isAIWrittenQuestion?: boolean
  /** The kind of question AI wrote, since it has no card to say so */
  icebreakerKind?: IcebreakerCardKind
  /** What the last restart replaced, so the facilitator can bring it back */
  replacedRound?: ReplacedIcebreakerRound | null
}

/** A question the Icebreaker asks and the round of answers it collects, read and written through getIcebreakerRound and setIcebreakerRound */
export interface IcebreakerRound {
  /** The answers to this question are saved under it */
  id: string
  /** Stored like checkInQuestion */
  question: string
  /** The deck card it came from: null when typed or written by AI, undefined in a meeting from before the deck */
  cardId?: string | null
  kind: IcebreakerCardKind
  /** AI wrote it, or the facilitator edited what AI wrote, so it counts toward a Starter team's AI meetings */
  isAIWritten: boolean
}

export interface ReplacedIcebreakerRound {
  round: IcebreakerRound
  /** The turns finished in that round, which finish again if it comes back */
  completedStageIds: string[]
  facilitatorStageId: string
}

export interface DiscussPhase extends GenericMeetingPhase {
  phaseType: 'discuss'
  stages: [DiscussStage, ...DiscussStage[]]
}

export interface EstimatePhase extends GenericMeetingPhase {
  phaseType: 'ESTIMATE'
  stages: EstimateStage[]
}

export interface ReflectPhase extends GenericMeetingPhase {
  phaseType: 'reflect'
  stages: [ReflectStage]
  teamId: string
  focusedPromptId?: string
}

export interface TeamHealthPhase extends GenericMeetingPhase {
  phaseType: 'TEAM_HEALTH'
  stages: [TeamHealthStage]
  // in a retro, the Team Health check this phase showed, saved once the retro is done with it
  teamHealthMeetingId?: string | null
}

export interface TeamPromptResponsesPhase extends GenericMeetingPhase {
  phaseType: 'RESPONSES'
  stages: [TeamPromptResponseStage, ...TeamPromptResponseStage[]]
}

export interface TeamHealthResponseStage extends GenericMeetingStage {
  phaseType: 'TEAM_HEALTH_RESPONSE'
  questionId: number
  discussionId: string
}

export interface TeamHealthResponsePhase extends GenericMeetingPhase {
  phaseType: 'TEAM_HEALTH_RESPONSE'
  stages: [TeamHealthResponseStage, ...TeamHealthResponseStage[]]
}

export interface TeamHealthIntroStage extends GenericMeetingStage {
  phaseType: 'TEAM_HEALTH_INTRO'
}

export interface TeamHealthIntroPhase extends GenericMeetingPhase {
  phaseType: 'TEAM_HEALTH_INTRO'
  stages: [TeamHealthIntroStage]
}

export interface TeamHealthResultStage extends GenericMeetingStage {
  phaseType: 'TEAM_HEALTH_RESULT'
  questionId: number
  sortOrder: number
  discussionId: string
}

export interface TeamHealthResultPhase extends GenericMeetingPhase {
  phaseType: 'TEAM_HEALTH_RESULT'
  stages: [TeamHealthResultStage, ...TeamHealthResultStage[]]
}

export interface UpdatesPhase extends GenericMeetingPhase {
  phaseType: 'updates'

  stages: [UpdatesStage, ...UpdatesStage[]]
}

export type RetroMeetingPhase =
  | CheckInPhase
  | TeamHealthPhase
  | UpdatesPhase
  | ReflectPhase
  | GroupPhase
  | VotePhase
  | DiscussPhase

export type PokerMeetingPhase = CheckInPhase | ScopePhase | EstimatePhase

export type CheckInMeetingPhase =
  | CheckInPhase
  | TeamHealthPhase
  | UpdatesPhase
  | FirstCallPhase
  | LastCallPhase
  | AgendaItemPhase

export type TeamPromptPhase = TeamPromptResponsesPhase

export type TeamHealthMeetingPhase =
  | TeamHealthIntroPhase
  | TeamHealthResponsePhase
  | TeamHealthResultPhase

export type NewMeetingPhase =
  | RetroMeetingPhase
  | PokerMeetingPhase
  | CheckInMeetingPhase
  | TeamPromptPhase
  | TeamHealthMeetingPhase

type TupleToArray<T> = T extends (infer U)[] ? U : never
export type NewMeetingStage = TupleToArray<NewMeetingPhase['stages']>
