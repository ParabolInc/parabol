import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import getKysely from '../../../postgres/getKysely'

export const isAutoEndDue = sql<boolean>`
  "autoEndsAt" < CURRENT_TIMESTAMP
  AND ("scheduledEndTime" IS NULL OR "scheduledEndTime" < CURRENT_TIMESTAMP)
`

// If two callers try to end the same meeting, the first to set endedAt wins.
// The sweep rechecks the deadline in that update in case someone resumed or
// rescheduled the meeting. It keeps autoEndsAt so History can show that Parabol
// ended the meeting. All other callers clear it.
const claimMeetingEnd = async (meetingId: string, requireAutoEndDue = false) => {
  const {numUpdatedRows} = await getKysely()
    .updateTable('NewMeeting')
    .set({endedAt: sql`CURRENT_TIMESTAMP`})
    .$if(!requireAutoEndDue, (qb) => qb.set({autoEndsAt: null}))
    .where('id', '=', meetingId)
    .where('endedAt', 'is', null)
    .$if(requireAutoEndDue, (qb) => qb.where(isAutoEndDue))
    .executeTakeFirst()
  if (numUpdatedRows === 0n) {
    const message = requireAutoEndDue
      ? 'Meeting is no longer due to auto end'
      : 'Meeting already ended'
    throw new GraphQLError(message, {extensions: {code: 'CONFLICT'}})
  }
}

export default claimMeetingEnd
