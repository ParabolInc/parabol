import {sql} from 'kysely'
import ms from 'ms'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import getKysely from '../../../postgres/getKysely'
import {Logger} from '../../../utils/Logger'
import publish from '../../../utils/publish'
import type {DataLoaderWorker} from '../../graphql'

const THROTTLE_SECONDS = ms('5m') / 1000

const touchMeetingActivity = async (dataLoader: DataLoaderWorker, meetingId: string) => {
  const updatedMeeting = await getKysely()
    .with('meetingBeforeUpdate', (qb) =>
      qb.selectFrom('NewMeeting').select('autoEndsAt').where('id', '=', meetingId)
    )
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
    .returning([
      'teamId',
      sql<boolean>`(SELECT "autoEndsAt" FROM "meetingBeforeUpdate") IS NOT NULL`.as('wasMarked')
    ])
    .executeTakeFirst()
    .catch((error) => {
      Logger.error(`Failed to record activity for meeting ${meetingId}`, error)
    })
  if (!updatedMeeting) return
  dataLoader.clearAll('newMeetings')
  if (updatedMeeting.wasMarked) {
    publish(SubscriptionChannel.TEAM, updatedMeeting.teamId, 'MeetingRescuedPayload', {meetingId})
  }
}

export default touchMeetingActivity
