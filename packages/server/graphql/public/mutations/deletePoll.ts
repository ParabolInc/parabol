import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import {CipherId} from '../../../utils/CipherId'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const deletePoll: MutationResolvers['deletePoll'] = async (
  _source,
  {pollId: pollClientId},
  {dataLoader, socketId: mutatorId}
) => {
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const [pollId] = CipherId.fromClient(pollClientId)
  const poll = await dataLoader.get('polls').loadNonNull(pollId)
  const meetingId = poll.meetingId!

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
