import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'
import {loadPollFromClientId} from '../rules/loadPollFromClientId'

const votePoll: MutationResolvers['votePoll'] = async (
  _source,
  {pollId: pollClientId, optionIds: optionClientIds},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const poll = await loadPollFromClientId(pollClientId, dataLoader)
  if (poll instanceof GraphQLError) throw poll
  const {id: pollId, meetingId, allowMultiple} = poll
  if (!meetingId) {
    throw new GraphQLError('Poll is not in a meeting', {extensions: {code: 'NOT_FOUND'}})
  }

  const decodedOptionIds = [...new Set(optionClientIds)].map((optionClientId) => {
    const [optionId, , entity] = CipherId.fromClient(optionClientId)
    return entity === 'pollOption' ? optionId : null
  })
  const pollOptions = await dataLoader.get('pollOptions').load(pollId)
  const pollOptionIds = new Set(pollOptions.map(({id}) => id))
  const chosenOptionIds = decodedOptionIds.filter(
    (optionId): optionId is number => optionId !== null && pollOptionIds.has(optionId)
  )
  if (chosenOptionIds.length !== decodedOptionIds.length) {
    throw new GraphQLError('Every choice must belong to this poll', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  if (!allowMultiple && chosenOptionIds.length > 1) {
    throw new GraphQLError('This poll takes one choice', {extensions: {code: 'BAD_USER_INPUT'}})
  }

  await getKysely()
    .transaction()
    .execute(async (trx) => {
      const lockedPoll = await trx
        .selectFrom('Poll')
        .select(['endedAt', 'deletedAt'])
        .where('id', '=', pollId)
        .forUpdate()
        .executeTakeFirst()
      if (!lockedPoll) {
        throw new GraphQLError('Poll not found', {extensions: {code: 'NOT_FOUND'}})
      }
      if (lockedPoll.deletedAt) {
        throw new GraphQLError('Poll was deleted', {extensions: {code: 'CONFLICT'}})
      }
      if (lockedPoll.endedAt) {
        throw new GraphQLError('Poll is closed', {extensions: {code: 'CONFLICT'}})
      }
      const meeting = await trx
        .selectFrom('NewMeeting')
        .select('endedAt')
        .where('id', '=', meetingId)
        .executeTakeFirst()
      if (!meeting) {
        throw new GraphQLError('Meeting not found', {extensions: {code: 'INTERNAL_SERVER_ERROR'}})
      }
      if (meeting.endedAt) {
        throw new GraphQLError('Meeting has already ended', {extensions: {code: 'CONFLICT'}})
      }
      await trx
        .updateTable('PollOption')
        .set({voteUserIds: sql`array_remove("voteUserIds", ${viewerId})`})
        .where('pollId', '=', pollId)
        .execute()
      if (chosenOptionIds.length > 0) {
        await trx
          .updateTable('PollOption')
          .set({voteUserIds: sql`array_append("voteUserIds", ${viewerId})`})
          .where('id', 'in', chosenOptionIds)
          .execute()
      }
    })
  dataLoader.get('polls').clear(pollId)
  dataLoader.get('pollOptions').clear(pollId)

  const data = {pollId}
  publish(SubscriptionChannel.MEETING, meetingId, 'VotePollPayload', data, subOptions)
  return data
}

export default votePoll
