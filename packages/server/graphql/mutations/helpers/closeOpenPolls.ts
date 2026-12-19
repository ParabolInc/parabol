import {sql} from 'kysely'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import publish from '../../../utils/publish'
import type {DataLoaderWorker} from '../../graphql'

const closeOpenPolls = async (meetingId: string, dataLoader: DataLoaderWorker) => {
  const closedPolls = await getKysely()
    .updateTable('Poll')
    .set({endedAt: sql`CURRENT_TIMESTAMP`})
    .where('meetingId', '=', meetingId)
    .where('endedAt', 'is', null)
    .where('deletedAt', 'is', null)
    .returning('id')
    .execute()
  closedPolls.forEach(({id: pollId}) => {
    dataLoader.get('polls').clear(pollId)
    publish(SubscriptionChannel.MEETING, meetingId, 'ClosePollPayload', {pollId})
  })
}

export default closeOpenPolls
