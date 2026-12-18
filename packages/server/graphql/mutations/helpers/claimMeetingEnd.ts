import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import getKysely from '../../../postgres/getKysely'

export const isAutoEndDue = sql<boolean>`
  "autoEndsAt" < CURRENT_TIMESTAMP
  AND ("scheduledEndTime" IS NULL OR "scheduledEndTime" < CURRENT_TIMESTAMP)
`

// A sweep claims against the promised end date too, so a meeting rescued between the sweep's select
// and this claim is left open. Ending it cannot be undone, so the claim itself has to be the guard.
// Every other claim clears the date, so one still on an ended meeting says the sweep ended it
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
