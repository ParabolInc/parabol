import type {DataLoaderWorker} from '../graphql/graphql'
import type {IcebreakerResponse} from '../postgres/types'
import type {CheckInPhase, IcebreakerRound} from '../postgres/types/NewMeetingPhase'

// Meetings from before the deck use the phase id for their first round.
export const getIcebreakerRoundId = (phase: CheckInPhase) => phase.icebreakerRoundId ?? phase.id

export const getIcebreakerKind = async (phase: CheckInPhase, dataLoader: DataLoaderWorker) => {
  const {icebreakerCardId, icebreakerKind} = phase
  if (icebreakerKind) return icebreakerKind
  if (!icebreakerCardId) return 'question'
  const card = await dataLoader.get('icebreakerCards').load(icebreakerCardId)
  return card?.kind ?? 'question'
}

export const getIcebreakerRound = async (
  phase: CheckInPhase,
  dataLoader: DataLoaderWorker
): Promise<IcebreakerRound> => ({
  id: getIcebreakerRoundId(phase),
  question: phase.checkInQuestion,
  cardId: phase.icebreakerCardId,
  kind: await getIcebreakerKind(phase, dataLoader),
  isAIWritten: !!phase.isAIWrittenQuestion
})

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
