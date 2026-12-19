import {sql} from 'kysely'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import type {DataLoaderInstance} from '../../../dataloader/RootDataLoader'
import getKysely from '../../../postgres/getKysely'
import getDefaultTeamFacilitator from './getDefaultTeamFacilitator'

interface Contribution {
  meetingId: string
  userId: string
}

const getContributions = async (meetingIds: string[]) => {
  const idList = sql.join(meetingIds)
  const {rows} = await sql<Contribution>`
    SELECT "meetingId", "userId" FROM (
      SELECT "meetingId", "creatorId" AS "userId" FROM "RetroReflection"
        WHERE "meetingId" IN (${idList}) AND "isActive"
      UNION
      SELECT "meetingId", "userId" FROM "TeamPromptResponse" WHERE "meetingId" IN (${idList})
      UNION
      SELECT "meetingId", "userId" FROM "TeamHealthResponse" WHERE "meetingId" IN (${idList})
      UNION
      SELECT "meetingId", "userId" FROM "TaskEstimate" WHERE "meetingId" IN (${idList})
      UNION
      SELECT "meetingId", "createdBy" AS "userId" FROM "Task" WHERE "meetingId" IN (${idList})
      UNION
      SELECT "meetingId", split_part("teamMemberId", '::', 1) AS "userId" FROM "AgendaItem"
        WHERE "meetingId" IN (${idList}) AND "isActive"
      UNION
      SELECT "Discussion"."meetingId", "Comment"."createdBy" AS "userId" FROM "Comment"
        INNER JOIN "Discussion" ON "Discussion"."id" = "Comment"."discussionId"
        WHERE "Discussion"."meetingId" IN (${idList}) AND "Comment"."isActive"
      UNION
      SELECT "meetingId", unnest("voterIds") AS "userId" FROM "RetroReflectionGroup"
        WHERE "meetingId" IN (${idList}) AND "isActive"
      UNION
      SELECT "id" AS "meetingId", jsonb_path_query("phases", '$[*].stages[*].scores[*].userId') #>> '{}' AS "userId"
        FROM "NewMeeting" WHERE "id" IN (${idList})
      UNION
      SELECT "id" AS "meetingId", jsonb_path_query("phases", '$[*].stages[*].votes[*].userId') #>> '{}' AS "userId"
        FROM "NewMeeting" WHERE "id" IN (${idList})
    ) AS contributions
    WHERE "userId" IS NOT NULL
  `.execute(getKysely())
  return rows
}

/**
 * The people an idle meeting's fate matters to: whoever facilitates it, and whoever put something in it.
 * Joining or opening a meeting is neither, so a teammate who only ever looked at it is left out.
 * Only people still on the meeting's team are returned, since anyone else can no longer reach it.
 * A meeting with none of those left on the team goes to the team's default facilitator, the same
 * fallback the end path uses, so while anyone is left on the team somebody is told.
 * Maps each recipient to the given meetings they are a recipient for
 */
const getIdleMeetingRecipients = async (
  meetingIds: string[],
  dataLoader: DataLoaderInstance
): Promise<Map<string, string[]>> => {
  const meetingIdsByRecipient = new Map<string, string[]>()
  if (meetingIds.length === 0) return meetingIdsByRecipient
  // loadMany returns errors as values. A failed lookup must reject so the sweep retries the warning.
  const [meetings, contributions] = await Promise.all([
    Promise.all(meetingIds.map((id) => dataLoader.get('newMeetings').loadNonNull(id))),
    getContributions(meetingIds)
  ])
  const teamIds = [...new Set(meetings.map(({teamId}) => teamId))]
  const teamMembers = (
    await Promise.all(teamIds.map((id) => dataLoader.get('teamMembersByTeamId').load(id)))
  ).flat()
  const teamMemberIds = new Set(teamMembers.map(({id}) => id))
  const candidates = [
    ...meetings.flatMap(({id: meetingId, facilitatorUserId}) =>
      facilitatorUserId ? [{meetingId, userId: facilitatorUserId}] : []
    ),
    ...contributions
  ]
  const teamIdByMeetingId = new Map(meetings.map(({id, teamId}) => [id, teamId]))
  candidates.forEach(({meetingId, userId}) => {
    const teamId = teamIdByMeetingId.get(meetingId)
    if (!teamId || !teamMemberIds.has(TeamMemberId.join(teamId, userId))) return
    const recipientMeetingIds = meetingIdsByRecipient.get(userId) ?? []
    if (recipientMeetingIds.includes(meetingId)) return
    meetingIdsByRecipient.set(userId, [...recipientMeetingIds, meetingId])
  })
  const meetingIdsWithRecipient = new Set([...meetingIdsByRecipient.values()].flat())
  const orphanedMeetings = meetings.filter(({id}) => !meetingIdsWithRecipient.has(id))
  const defaultFacilitatorIds = await Promise.all(
    orphanedMeetings.map(({teamId}) => getDefaultTeamFacilitator(teamId, dataLoader))
  )
  orphanedMeetings.forEach(({id: meetingId}, idx) => {
    const userId = defaultFacilitatorIds[idx]
    if (!userId) return
    meetingIdsByRecipient.set(userId, [...(meetingIdsByRecipient.get(userId) ?? []), meetingId])
  })
  return meetingIdsByRecipient
}

export default getIdleMeetingRecipients
