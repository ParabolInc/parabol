import type {CheckInResponse} from '../postgres/types'
import type {CheckInPhase} from '../postgres/types/NewMeetingPhase'

// every question the Icebreaker asks collects its own round of answers, and the first round is the phase's own
export const getCheckInRoundId = ({checkInRoundId, id}: CheckInPhase) => checkInRoundId ?? id

// an answer shows to everyone once its author's turn has started, and stays shown after it ends
export const isCheckInTurnStarted = (
  stage: {id: string; isComplete: boolean},
  facilitatorStageId: string
) => stage.isComplete || stage.id === facilitatorStageId

// notes stay private, so only what the person will share makes an answer ready
export const hasShareableAnswer = ({text, spectrumPosition, gifUrl}: CheckInResponse) =>
  !!text || spectrumPosition !== null || !!gifUrl

// private notes still count as an answer for the person who wrote them
export const hasAnswer = (response: CheckInResponse) =>
  hasShareableAnswer(response) || !!response.notes
