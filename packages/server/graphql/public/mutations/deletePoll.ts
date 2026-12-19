import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'
import {loadPollFromClientId} from '../rules/loadPollFromClientId'

const deletePoll: MutationResolvers['deletePoll'] = async (
  _source,
  {pollId: pollClientId},
  {dataLoader, socketId: mutatorId}
) => {
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const poll = await loadPollFromClientId(pollClientId, dataLoader)
  if (poll instanceof GraphQLError) throw poll
  const {id: pollId, meetingId} = poll
  if (!meetingId) {
    throw new GraphQLError('Poll is not in a meeting', {extensions: {code: 'NOT_FOUND'}})
  }

  const deletedPoll = await getKysely()
    .updateTable('Poll')
    .set({deletedAt: sql`CURRENT_TIMESTAMP`})
    .where('id', '=', pollId)
    .where('deletedAt', 'is', null)
    .returning('id')
    .executeTakeFirst()
  if (!deletedPoll) {
    throw new GraphQLError('Poll was already deleted', {extensions: {code: 'CONFLICT'}})
  }
  dataLoader.get('polls').clear(pollId)

  const data = {pollId}
  publish(SubscriptionChannel.MEETING, meetingId, 'DeletePollPayload', data, subOptions)
  return data
}

export default deletePoll
