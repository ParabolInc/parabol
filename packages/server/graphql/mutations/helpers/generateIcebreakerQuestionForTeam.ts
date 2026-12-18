import type {CheckInPhase} from '../../../postgres/types/NewMeetingPhase'
import {
  getAnsweredIcebreakerQuestions,
  getIcebreakerCard,
  getQuestionText
} from '../../../utils/dealIcebreakerCard'
import type {IcebreakerCardKind} from '../../../utils/icebreakerDeck'
import OpenAIServerManager from '../../../utils/OpenAIServerManager'
import type {DataLoaderWorker} from '../../graphql'
import canAccessAI from './canAccessAI'

// the questions the team answered most recently, so AI writes something new
const MAX_ASKED_QUESTIONS = 40

// null when AI can't write one: this server has no AI, the team may not use it, or the call failed
export const generateIcebreakerQuestionForTeam = async (
  teamId: string,
  checkInPhase: CheckInPhase,
  dataLoader: DataLoaderWorker,
  kind: Exclude<IcebreakerCardKind, 'spectrum'>
) => {
  if (!process.env.OPEN_AI_API_KEY) return null
  const team = await dataLoader.get('teams').loadNonNull(teamId)
  if (!(await canAccessAI(team, dataLoader))) return null
  const [completedMeetings, activeMeetings] = await Promise.all([
    dataLoader.get('completedMeetingsByTeamId').load(teamId),
    dataLoader.get('activeMeetingsByTeamId').load(teamId)
  ])
  const answeredQuestions = getAnsweredIcebreakerQuestions([
    ...completedMeetings,
    ...activeMeetings
  ])
  const skippedQuestions = (checkInPhase.skippedIcebreakerCardIds ?? []).flatMap(
    (cardId) => getIcebreakerCard(cardId)?.text ?? []
  )
  return new OpenAIServerManager().generateIcebreakerQuestion(
    [
      getQuestionText(checkInPhase.checkInQuestion),
      ...skippedQuestions,
      ...answeredQuestions.slice(0, MAX_ASKED_QUESTIONS)
    ],
    kind
  )
}
