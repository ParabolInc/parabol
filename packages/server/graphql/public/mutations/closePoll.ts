import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import {getUserId} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import publish from '../../../utils/publish'
import type {MutationResolvers} from '../resolverTypes'

const closePoll: MutationResolvers['closePoll'] = async (
  _source,
  {pollId: pollClientId},
  {authToken, dataLoader, socketId: mutatorId}
) => {
  const viewerId = getUserId(authToken)
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const [pollId] = CipherId.fromClient(pollClientId)
  const poll = await dataLoader.get('polls').loadNonNull(pollId)
  const meetingId = poll.meetingId!

  const closedPoll = await getKysely()
    .updateTable('Poll')
    .set({endedAt: sql`CURRENT_TIMESTAMP`, closedById: viewerId})
    .where('id', '=', pollId)
    .where('endedAt', 'is', null)
    .where('deletedAt', 'is', null)
    .returning('id')
    .executeTakeFirst()
  if (!closedPoll) {
    throw new GraphQLError('Poll is already closed or was deleted', {
      extensions: {code: 'CONFLICT'}
    })
  }
  dataLoader.get('polls').clear(pollId)

  const data = {pollId}
  publish(SubscriptionChannel.MEETING, meetingId, 'ClosePollPayload', data, subOptions)
  return data
}

export default closePoll
