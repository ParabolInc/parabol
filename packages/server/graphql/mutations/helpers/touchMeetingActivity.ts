import {sql} from 'kysely'
import ms from 'ms'
import getKysely from '../../../postgres/getKysely'
import {Logger} from '../../../utils/Logger'

const THROTTLE_SECONDS = ms('5m') / 1000

const touchMeetingActivity = async (meetingId: string) => {
  await getKysely()
    .updateTable('NewMeeting')
    .set({lastActivityAt: sql<Date>`CURRENT_TIMESTAMP`, autoEndsAt: null})
    .where('id', '=', meetingId)
    .where('endedAt', 'is', null)
    .where(({eb, or}) =>
      or([
        eb('autoEndsAt', 'is not', null),
        eb(
          'lastActivityAt',
          '<',
          sql<Date>`CURRENT_TIMESTAMP - ${THROTTLE_SECONDS}::int * interval '1 second'`
        )
      ])
    )
    .execute()
    .catch((error) => Logger.error(`Failed to record activity for meeting ${meetingId}`, error))
}

export default touchMeetingActivity
