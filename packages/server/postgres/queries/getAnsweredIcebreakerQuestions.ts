import type {NotNull} from 'kysely'
import {getQuestionText, toQuestionKey} from '../../utils/icebreakerQuestion'
import getKysely from '../getKysely'
import selectPlayedIcebreakers from './selectPlayedIcebreakers'

// The questions the team answered most recently, newest first and each once, whether a card, typed or written by AI
const getAnsweredIcebreakerQuestions = async (teamId: string, limit: number) => {
  const answeredQuestions = await getKysely()
    .selectFrom(selectPlayedIcebreakers(teamId).as('PlayedIcebreaker'))
    .select('question')
    .where('question', 'is not', null)
    .groupBy('question')
    .orderBy(({fn}) => fn.max('playedAt'), 'desc')
    .limit(limit)
    .$narrowType<{question: NotNull}>()
    .execute()
  const questionsByKey = new Map<string, string>()
  for (const {question} of answeredQuestions) {
    const questionKey = toQuestionKey(question)
    if (!questionKey || questionsByKey.has(questionKey)) continue
    questionsByKey.set(questionKey, getQuestionText(question))
  }
  return [...questionsByKey.values()]
}

export default getAnsweredIcebreakerQuestions
