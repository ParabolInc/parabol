import {sql} from 'kysely'
import getKysely from '../../../postgres/getKysely'
import getPhase from '../../../utils/getPhase'
import type {DataLoaderWorker} from '../../graphql'

const MIN_AI_QUESTION_ANSWERS = 3

const updateQualAIMeetingsCount = async (
  meetingId: string,
  teamId: string,
  dataLoader: DataLoaderWorker
) => {
  const [meetingMembers, team, reflections, meeting] = await Promise.all([
    dataLoader.get('meetingMembersByMeetingId').load(meetingId),
    dataLoader.get('teams').load(teamId),
    dataLoader.get('retroReflectionsByMeetingId').load(meetingId),
    dataLoader.get('newMeetings').loadNonNull(meetingId)
  ])
  if (meetingMembers.length < 3 || !team) return
  const usedAISummary = !!meeting.summary && reflections.length >= 5
  // an Icebreaker question AI wrote counts once enough people answered it, and a meeting counts once.
  // Someone who joins after the Icebreaker gets a turn that finishes without ever starting, so only started turns count
  const checkInPhase = getPhase(meeting.phases, 'checkin')
  const answeredAIQuestion =
    checkInPhase?.isAIWrittenQuestion &&
    checkInPhase.stages.filter(({isComplete, startAt}) => isComplete && startAt).length >=
      MIN_AI_QUESTION_ANSWERS
  if (!usedAISummary && !answeredAIQuestion) return
  const {qualAIMeetingsCount} = team
  // the increment runs in the database: a sweep ends many of one team's meetings at once, and
  // reading the count here to add one in JS would collapse all of them into a single +1
  await getKysely()
    .updateTable('Team')
    .set({qualAIMeetingsCount: sql<number>`"qualAIMeetingsCount" + 1`})
    .where('id', '=', teamId)
    .execute()
  team.qualAIMeetingsCount = qualAIMeetingsCount + 1
}

export default updateQualAIMeetingsCount
