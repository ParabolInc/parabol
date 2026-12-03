import {sql} from 'kysely'
import getKysely from '../../../postgres/getKysely'
import type {NewMeetingPhase} from '../../../postgres/types/NewMeetingPhase'

// saves a check to a retro's Team Health phase from outside the retro's own writes, as the check
// reveals or the retro starts it. It edits that one field in place and leaves a check already saved
const saveRetroTeamHealthMeetingId = async (
  retroMeetingId: string,
  phases: NewMeetingPhase[],
  teamHealthMeetingId: string
) => {
  const phaseIdx = phases.findIndex(({phaseType}) => phaseType === 'TEAM_HEALTH')
  if (phaseIdx === -1) return
  await getKysely()
    .updateTable('NewMeeting')
    .set({
      phases: sql`jsonb_set("phases", ${`{${phaseIdx},teamHealthMeetingId}`}::text[], to_jsonb(${teamHealthMeetingId}::text))`
    })
    .where('id', '=', retroMeetingId)
    .where(sql`"phases"->${phaseIdx}->>'teamHealthMeetingId'`, 'is', null)
    .execute()
}

export default saveRetroTeamHealthMeetingId
