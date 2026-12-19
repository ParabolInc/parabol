import {GraphQLError} from 'graphql'
import {Polls, SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const createPoll: MutationResolvers['createPoll'] = async (
  _source,
  {newPoll},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const {discussionId, threadSortOrder, allowMultiple, isAnonymous, hideResults} = newPoll
  const title = newPoll.title.trim()
  const optionTitles = newPoll.options.map((option) => option.title.trim())

  // VALIDATION
  if (title.length < Polls.MIN_TITLE_LENGTH) {
    throw new GraphQLError(
      `Poll title too short, provided title is ${title.length}, min ${Polls.MIN_TITLE_LENGTH}`,
      {extensions: {code: 'BAD_USER_INPUT'}}
    )
  }
  if (title.length > Polls.MAX_TITLE_LENGTH) {
    throw new GraphQLError(
      `Poll title too long, provided title is ${title.length}, max ${Polls.MAX_TITLE_LENGTH}`,
      {extensions: {code: 'BAD_USER_INPUT'}}
    )
  }
  if (optionTitles.length < Polls.MIN_OPTIONS) {
    throw new GraphQLError(
      `Poll has to have at least ${Polls.MIN_OPTIONS} options, provided ${optionTitles.length}`,
      {extensions: {code: 'BAD_USER_INPUT'}}
    )
  }
  if (optionTitles.length > Polls.MAX_OPTIONS) {
    throw new GraphQLError(
      `Poll can have at most ${Polls.MAX_OPTIONS} options, provided ${optionTitles.length}`,
      {extensions: {code: 'BAD_USER_INPUT'}}
    )
  }
  if (optionTitles.some((optionTitle) => optionTitle.length < Polls.MIN_OPTION_TITLE_LENGTH)) {
    throw new GraphQLError('All options need a title', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  if (optionTitles.some((optionTitle) => optionTitle.length > Polls.MAX_OPTION_TITLE_LENGTH)) {
    throw new GraphQLError(
      `Poll option titles can be at most ${Polls.MAX_OPTION_TITLE_LENGTH} characters`,
      {extensions: {code: 'BAD_USER_INPUT'}}
    )
  }
  const lowerCasedOptionTitles = new Set(
    optionTitles.map((optionTitle) => optionTitle.toLowerCase())
  )
  if (lowerCasedOptionTitles.size !== optionTitles.length) {
    throw new GraphQLError('Poll options must be different from each other', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const discussion = await dataLoader.get('discussions').loadNonNull(discussionId)
  const {meetingId, teamId} = discussion
  if (!meetingId) {
    throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
  }

  // RESOLUTION
  const pollId = await getKysely()
    .transaction()
    .execute(async (trx) => {
      // Meeting end must either close this poll or finish before we check endedAt.
      const meeting = await trx
        .selectFrom('NewMeeting')
        .select('endedAt')
        .where('id', '=', meetingId)
        .forShare()
        .executeTakeFirstOrThrow()
      if (meeting.endedAt) {
        throw new GraphQLError('Meeting has already ended', {extensions: {code: 'CONFLICT'}})
      }
      const {id} = await trx
        .insertInto('Poll')
        .values({
          createdById: viewerId,
          teamId,
          meetingId,
          discussionId,
          threadSortOrder,
          title,
          allowMultiple: allowMultiple ?? false,
          isAnonymous: isAnonymous ?? false,
          hideResults: hideResults ?? false
        })
        .returning('id')
        .executeTakeFirstOrThrow()
      await trx
        .insertInto('PollOption')
        .values(optionTitles.map((optionTitle) => ({pollId: id, title: optionTitle})))
        .execute()
      return id
    })

  const data = {pollId}
  publish(SubscriptionChannel.MEETING, meetingId, 'CreatePollPayload', data, subOptions)
  return data
}

export default createPoll
