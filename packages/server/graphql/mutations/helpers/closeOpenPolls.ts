import {sql} from 'kysely'
import getKysely from '../../../postgres/getKysely'

const closeOpenPolls = async (meetingId: string) => {
  await getKysely()
    .updateTable('Poll')
    .set({endedAt: sql`CURRENT_TIMESTAMP`})
    .where('meetingId', '=', meetingId)
    .where('endedAt', 'is', null)
    .where('deletedAt', 'is', null)
    .execute()
}

export default closeOpenPolls
