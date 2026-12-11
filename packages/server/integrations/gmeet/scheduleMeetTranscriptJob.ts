import ms from 'ms'
import getKysely from '../../postgres/getKysely'
import getMeetConnectedUserIds from './getMeetConnectedUserIds'

// Meet needs a moment to close out the conference record after the last participant leaves
const FIRST_CHECK_DELAY = ms('2m')

export const scheduleMeetTranscriptJob = async (meetingId: string, teamId: string) => {
  const pg = getKysely()
  const connectedUserIds = await getMeetConnectedUserIds(teamId)
  if (connectedUserIds.length === 0) return
  await pg
    .insertInto('ScheduledJob')
    .values({
      type: 'MEET_TRANSCRIPT',
      runAt: new Date(Date.now() + FIRST_CHECK_DELAY),
      meetingId
    })
    .execute()
}
