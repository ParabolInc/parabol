import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import getKysely from '../../../postgres/getKysely'

const claimMeetingEnd = async (meetingId: string) => {
  const {numUpdatedRows} = await getKysely()
    .updateTable('NewMeeting')
    .set({endedAt: sql`CURRENT_TIMESTAMP`})
    .where('id', '=', meetingId)
    .where('endedAt', 'is', null)
    .executeTakeFirst()
  if (numUpdatedRows === 0n) {
    throw new GraphQLError('Meeting already ended', {extensions: {code: 'CONFLICT'}})
  }
}

export default claimMeetingEnd
