import type {IcebreakerResponse} from '../postgres/types'
import type {CheckInPhase, IcebreakerRound} from '../postgres/types/NewMeetingPhase'
import {getIcebreakerCard} from './dealIcebreakerCard'

// the phase keeps its round in flat fields, which a meeting from before the deck only has checkInQuestion of,
// so its first round takes the phase's own id
export const getIcebreakerRound = (phase: CheckInPhase): IcebreakerRound => {
  const {id, icebreakerRoundId, checkInQuestion, icebreakerCardId, icebreakerKind} = phase
  return {
    id: icebreakerRoundId ?? id,
    question: checkInQuestion,
    cardId: icebreakerCardId,
    kind:
      (icebreakerCardId ? getIcebreakerCard(icebreakerCardId)?.kind : undefined) ??
      icebreakerKind ??
      'question',
    isAIWritten: !!phase.isAIWrittenQuestion
  }
}

export const setIcebreakerRound = (phase: CheckInPhase, round: IcebreakerRound) => {
  phase.icebreakerRoundId = round.id
  phase.checkInQuestion = round.question
  phase.icebreakerCardId = round.cardId
  phase.isAIWrittenQuestion = round.isAIWritten
  // a card says what kind of question it is, so only a question without one keeps a kind of its own
  phase.icebreakerKind = round.cardId ? undefined : round.kind
}

// an answer shows to everyone once its author's turn has started, and stays shown after it ends
export const isIcebreakerTurnStarted = (
  stage: {id: string; isComplete: boolean},
  facilitatorStageId: string
) => stage.isComplete || stage.id === facilitatorStageId

export const hasAnswer = ({text, spectrumPosition, gifUrl}: IcebreakerResponse) =>
  !!text || spectrumPosition !== null || !!gifUrl
