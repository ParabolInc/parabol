import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'
import {loadPollFromClientId} from '../rules/loadPollFromClientId'

const closePoll: MutationResolvers['closePoll'] = async (
  _source,
  {pollId: pollClientId},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const poll = await loadPollFromClientId(pollClientId, dataLoader)
  if (poll instanceof GraphQLError) throw poll
  const {id: pollId, meetingId} = poll
  if (!meetingId) {
    throw new GraphQLError('Poll is not in a meeting', {extensions: {code: 'NOT_FOUND'}})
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
        throw new GraphQLError('Poll is already closed', {extensions: {code: 'CONFLICT'}})
      }
      await trx
        .updateTable('Poll')
        .set({endedAt: sql`CURRENT_TIMESTAMP`, closedById: viewerId})
        .where('id', '=', pollId)
        .execute()
    })
  dataLoader.get('polls').clear(pollId)

  const data = {pollId}
  publish(SubscriptionChannel.MEETING, meetingId, 'ClosePollPayload', data, subOptions)
  return data
}

export default closePoll
