import {GraphQLError} from 'graphql'
import {getCheckInCard, getCheckInHistory} from '../../../utils/dealCheckInCard'
import OpenAIServerManager from '../../../utils/OpenAIServerManager'
import type {DataLoaderWorker} from '../../graphql'
import canAccessAI from './canAccessAI'

// the questions the team answered most recently, so AI writes something new
const MAX_ASKED_QUESTIONS = 40

export const generateCheckInQuestionForTeam = async (
  teamId: string,
  currentQuestionText: string,
  dataLoader: DataLoaderWorker
) => {
  if (!process.env.OPEN_AI_API_KEY) {
    throw new GraphQLError('This server has no AI, so it can’t write a question', {
      extensions: {code: 'NOT_IMPLEMENTED'}
    })
  }
  const team = await dataLoader.get('teams').loadNonNull(teamId)
  const organization = await dataLoader.get('organizations').loadNonNull(team.orgId)
  if (!organization.useAI) {
    throw new GraphQLError('Your organization turned AI off', {extensions: {code: 'FORBIDDEN'}})
  }
  if (!(await canAccessAI(team, dataLoader))) {
    throw new GraphQLError('Your team has used the AI meetings that come with the Starter plan', {
      extensions: {code: 'UPGRADE_REQUIRED'}
    })
  }
  const [completedMeetings, activeMeetings] = await Promise.all([
    dataLoader.get('completedMeetingsByTeamId').load(teamId),
    dataLoader.get('activeMeetingsByTeamId').load(teamId)
  ])
  const {lastPlayedAt} = getCheckInHistory([...completedMeetings, ...activeMeetings])
  const askedQuestions = [...lastPlayedAt.entries()]
    .sort(([, playedAt], [, otherPlayedAt]) => otherPlayedAt - playedAt)
    .slice(0, MAX_ASKED_QUESTIONS)
    .flatMap(([cardId]) => getCheckInCard(cardId)?.text ?? [])
  const question = await new OpenAIServerManager().generateCheckInQuestion([
    currentQuestionText,
    ...askedQuestions
  ])
  if (!question) {
    throw new GraphQLError('AI couldn’t write a question just now. Try again, or deal one', {
      extensions: {code: 'SERVICE_UNAVAILABLE'}
    })
  }
  return question
}
