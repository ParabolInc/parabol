import type {IcebreakerResponse} from '../postgres/types'
import type {CheckInPhase} from '../postgres/types/NewMeetingPhase'

// every question the Icebreaker asks collects its own round of answers, and the first round is the phase's own
export const getIcebreakerRoundId = ({icebreakerRoundId, id}: CheckInPhase) =>
  icebreakerRoundId ?? id

// an answer shows to everyone once its author's turn has started, and stays shown after it ends
export const isIcebreakerTurnStarted = (
  stage: {id: string; isComplete: boolean},
  facilitatorStageId: string
) => stage.isComplete || stage.id === facilitatorStageId

export const hasAnswer = ({text, spectrumPosition, gifUrl}: IcebreakerResponse) =>
  !!text || spectrumPosition !== null || !!gifUrl
