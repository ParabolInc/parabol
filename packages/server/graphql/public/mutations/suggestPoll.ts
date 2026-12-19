import {GraphQLError} from 'graphql'
import {Polls} from 'parabol-client/types/constEnums'
import type {Discussion} from '../../../postgres/types'
import OpenAIServerManager from '../../../utils/OpenAIServerManager'
import type {DataLoaderWorker} from '../../graphql'
import canAccessAI from '../../mutations/helpers/canAccessAI'
import type {MutationResolvers} from '../resolverTypes'

const MAX_COMMENT_CHARS = 4000
const MAX_TOPIC_CHARS = 1000
const MAX_SUGGESTED_OPTIONS = 4

const loadTopicText = async (discussion: Discussion, dataLoader: DataLoaderWorker) => {
  const {discussionTopicType, discussionTopicId} = discussion
  switch (discussionTopicType) {
    case 'reflectionGroup': {
      const reflectionGroup = await dataLoader.get('retroReflectionGroups').load(discussionTopicId)
      return reflectionGroup?.title ?? ''
    }
    case 'agendaItem': {
      const agendaItem = await dataLoader.get('agendaItems').load(discussionTopicId)
      return agendaItem?.content ?? ''
    }
    case 'teamHealthQuestion': {
      const question = await dataLoader.get('teamHealthQuestions').load(Number(discussionTopicId))
      if (!question) return ''
      const category = await dataLoader.get('teamHealthCategories').load(question.categoryId)
      return category ? `${category.name}: ${question.question}` : question.question
    }
    default:
      return ''
  }
}

const pickRecentCommentText = (commentTexts: string[]) => {
  const recentCommentTexts: string[] = []
  let remainingChars = MAX_COMMENT_CHARS
  for (let idx = commentTexts.length - 1; idx >= 0 && remainingChars > 0; idx--) {
    const commentText = commentTexts[idx]!.slice(0, remainingChars)
    recentCommentTexts.unshift(commentText)
    remainingChars -= commentText.length
  }
  return recentCommentTexts
}

const clampText = (text: string, maxLength: number) => text.trim().slice(0, maxLength).trim()

const suggestPoll: MutationResolvers['suggestPoll'] = async (
  _source,
  {discussionId},
  {dataLoader}
) => {
  const discussion = await dataLoader.get('discussions').loadNonNull(discussionId)
  const {meetingId, teamId} = discussion
  const meeting = await dataLoader.get('newMeetings').loadNonNull(meetingId)
  if (meeting.endedAt) {
    throw new GraphQLError('Meeting has already ended', {extensions: {code: 'CONFLICT'}})
  }
  if (!process.env.OPEN_AI_API_KEY) {
    throw new GraphQLError('AI isn’t set up on this Parabol server', {
      extensions: {code: 'NOT_IMPLEMENTED'}
    })
  }
  const team = await dataLoader.get('teams').loadNonNull(teamId)
  if (!(await canAccessAI(team, dataLoader, true))) {
    throw new GraphQLError('AI is turned off for this organization', {
      extensions: {code: 'FORBIDDEN'}
    })
  }

  const [topicText, comments] = await Promise.all([
    loadTopicText(discussion, dataLoader),
    dataLoader.get('commentsByDiscussionId').load(discussionId)
  ])
  const liveCommentTexts = comments
    .filter((comment) => comment.isActive)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((comment) => comment.plaintextContent.trim())
    .filter(Boolean)
  const manager = new OpenAIServerManager()
  const rawSuggestion = await manager.suggestPoll(
    topicText.trim().slice(0, MAX_TOPIC_CHARS),
    pickRecentCommentText(liveCommentTexts)
  )
  const title = clampText(rawSuggestion?.title ?? '', Polls.MAX_TITLE_LENGTH)
  const optionTitlesByLowerCase = new Map<string, string>()
  for (const option of rawSuggestion?.options ?? []) {
    const optionTitle = clampText(option, Polls.MAX_OPTION_TITLE_LENGTH)
    const optionKey = optionTitle.toLowerCase()
    if (optionTitle && !optionTitlesByLowerCase.has(optionKey)) {
      optionTitlesByLowerCase.set(optionKey, optionTitle)
    }
  }
  const options = [...optionTitlesByLowerCase.values()].slice(0, MAX_SUGGESTED_OPTIONS)
  if (title.length < Polls.MIN_TITLE_LENGTH || options.length < Polls.MIN_OPTIONS) {
    throw new GraphQLError('The AI could not suggest a poll. Try again', {
      extensions: {code: 'SERVICE_UNAVAILABLE'}
    })
  }
  return {title, options}
}

export default suggestPoll
