import {sql} from 'kysely'
import getKysely from '../../../postgres/getKysely'
import {Logger} from '../../../utils/Logger'

const touchMeetingActivity = async (meetingId: string) => {
  await getKysely()
    .updateTable('NewMeeting')
    .set({lastActivityAt: sql<Date>`CURRENT_TIMESTAMP`, autoEndsAt: null})
    .where('id', '=', meetingId)
    .where('endedAt', 'is', null)
    .execute()
    .catch((error) => Logger.error(`Failed to record activity for meeting ${meetingId}`, error))
}

export default touchMeetingActivity
