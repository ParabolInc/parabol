import {sql} from 'kysely'
import getKysely from '../getKysely'

interface MeetingPhase {
  phase: unknown
  ordinality: number
}

// A check-in's Icebreaker counts as played once the meeting moved past it, or every turn in it finished
const selectPlayedIcebreakers = (teamId: string) =>
  getKysely()
    .selectFrom('NewMeeting')
    .crossJoinLateral(
      sql<MeetingPhase>`jsonb_array_elements("NewMeeting"."phases") WITH ORDINALITY`.as<'CheckIn'>(
        sql`"CheckIn"("phase", "ordinality")`
      )
    )
    .select([
      sql<string | null>`"CheckIn"."phase"->>'icebreakerCardId'`.as('cardId'),
      sql<string | null>`"CheckIn"."phase"->>'checkInQuestion'`.as('question'),
      'NewMeeting.createdAt as playedAt'
    ])
    .where('NewMeeting.teamId', '=', teamId)
    .where(sql<boolean>`"CheckIn"."phase"->>'phaseType' = 'checkin'`)
    .where(({or}) =>
      or([
        sql<boolean>`NOT ("CheckIn"."phase"->'stages' @> '[{"isComplete": false}]')`,
        sql<boolean>`EXISTS (
          SELECT 1 FROM jsonb_array_elements("NewMeeting"."phases") WITH ORDINALITY AS "LaterPhase"("phase", "ordinality")
          WHERE "LaterPhase"."ordinality" > "CheckIn"."ordinality"
            AND jsonb_path_exists("LaterPhase"."phase", '$.stages[*] ? (@.startAt != null)')
        )`
      ])
    )

export default selectPlayedIcebreakers
